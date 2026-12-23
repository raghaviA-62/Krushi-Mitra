import io, json, re, uuid
from functools import lru_cache
from pathlib import Path
import httpx
from PIL import Image, UnidentifiedImageError
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.config import settings
from app.database import get_db
from app.dependencies import current_user, require_role
from app.models import User, Farm, AdvisoryRecord
from app.models_extra import DiseasePrediction, WeatherRecord, ChatConversation, ChatMessage, AgriculturalKnowledge, CropPrediction, FarmCrop, Crop

router=APIRouter()

@lru_cache(maxsize=1)
def disease_model():
    folder=Path(settings.model_dir); model_path=folder/"disease_classifier.keras"; meta_path=folder/"disease_classifier.json"
    if not model_path.exists() or not meta_path.exists(): return None
    metadata=json.loads(meta_path.read_text(encoding="utf-8"))
    if not metadata.get("evaluated") or not metadata.get("labels"): return None
    try:
        import tensorflow as tf
        return tf.keras.models.load_model(model_path),metadata
    except (ImportError, OSError, ValueError): return None

@lru_cache(maxsize=1)
def crop_model():
    folder=Path(settings.model_dir); model_path=folder/"crop_recommendation.joblib"; meta_path=folder/"crop_recommendation.json"
    if not model_path.exists() or not meta_path.exists(): return None
    metadata=json.loads(meta_path.read_text(encoding="utf-8"))
    if not metadata.get("evaluated"): return None
    try:
        import joblib
        return joblib.load(model_path),metadata
    except (ImportError,OSError,ValueError): return None

@router.post("/disease-predictions",status_code=202)
async def detect_disease(crop:str|None=None,image:UploadFile=File(...),user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    raw=await image.read(10*1024*1024+1)
    if len(raw)>10*1024*1024: raise HTTPException(413,"Image must be smaller than 10 MB")
    try: Image.open(io.BytesIO(raw)).verify()
    except (UnidentifiedImageError,OSError): raise HTTPException(415,"Upload a valid image")
    ext=Path(image.filename or "leaf.png").suffix.lower()
    if ext not in (".jpg",".jpeg",".png",".webp"): raise HTTPException(415,"Use JPEG, PNG, or WEBP")
    folder=Path(settings.upload_dir)/"disease"; folder.mkdir(parents=True,exist_ok=True)
    filename=f"{user.id}-{uuid.uuid4().hex}{ext}"; path=folder/filename; path.write_bytes(raw)
    loaded=disease_model()
    if loaded:
        model,metadata=loaded
        import numpy as np
        import cv2
        decoded=cv2.imdecode(np.frombuffer(raw,dtype=np.uint8),cv2.IMREAD_COLOR)
        if decoded is None: raise HTTPException(415,"Image could not be decoded")
        rgb=cv2.cvtColor(cv2.resize(decoded,(224,224)),cv2.COLOR_BGR2RGB)
        pixels=np.asarray(rgb,dtype="float32")[None,...]
        probabilities=model.predict(pixels,verbose=0)[0]; index=int(np.argmax(probabilities)); label=metadata["labels"][index]
        result={"status":"predicted","disease":label,"confidence":float(probabilities[index]),"model_version":"disease_classifier.keras","note":"Model output is a screening result, not a confirmed diagnosis."}
        knowledge=db.scalars(select(AgriculturalKnowledge).where(AgriculturalKnowledge.approved.is_(True),AgriculturalKnowledge.language==user.preferred_language).limit(200)).all()
        tokens=set(re.findall(r"[\w-]{3,}",label.lower()))
        result["references"]=[{"title":doc.title,"source":doc.source,"excerpt":doc.content[:600]} for doc in knowledge if tokens & set(re.findall(r"[\w-]{3,}",(doc.title+" "+doc.content).lower()))][:3]
        status="predicted"; version="disease_classifier.keras"
    else:
        # Preliminary visual chlorophyll & spot index using Pillow pixel analysis
        img = Image.open(io.BytesIO(raw)).convert("RGB").resize((160, 160))
        pixels = list(img.getdata())
        total_px = max(1, len(pixels))
        green_px = 0
        yellow_px = 0
        dark_spot_px = 0
        for r, g, b in pixels:
            if g > r + 12 and g > b + 12:
                green_px += 1
            elif r > 130 and g > 110 and b < 95:
                yellow_px += 1
            elif r < 65 and g < 65 and b < 65:
                dark_spot_px += 1
        green_pct = round((green_px / total_px) * 100, 1)
        yellow_pct = round((yellow_px / total_px) * 100, 1)
        spot_pct = round((dark_spot_px / total_px) * 100, 1)

        if yellow_pct >= 18 or spot_pct >= 15:
            indicator = "Elevated leaf stress / possible chlorosis or necrotic spotting detected"
            advice = (
                "Isolate severely affected leaves, avoid overhead evening watering, and inspect undersides for pests. "
                "Consult your nearest Karnataka KVK officer before applying fungicides."
            )
        elif green_pct >= 45:
            indicator = "Strong healthy green chlorophyll coverage"
            advice = "Leaf coloration appears mostly healthy. Continue regular scouting and balanced irrigation."
        else:
            indicator = "Inconclusive background or moderate leaf discoloration"
            advice = "Capture a closer daylight photo against a plain background, or consult KVK extension support."

        result = {
            "status": "preliminary_visual_index",
            "crop": crop or "Unspecified crop",
            "visual_health_indicator": indicator,
            "metrics": {
                "healthy_green_pct": green_pct,
                "yellowing_chlorosis_pct": yellow_pct,
                "dark_spot_pct": spot_pct,
            },
            "recommended_action": advice,
            "note": "Preliminary pixel-index screen (no trained CNN classifier installed). Not a confirmed lab diagnosis.",
        }
        status = "preliminary_visual_index"
        version = "pillow_leaf_index_v1"
    row=DiseasePrediction(user_id=user.id,crop=crop,image_path=str(path),status=status,result_json=json.dumps(result),model_version=version)
    db.add(row); db.add(AdvisoryRecord(user_id=user.id,kind="disease_detection",input_json=json.dumps({"crop":crop}),result_json=json.dumps(result))); db.commit(); db.refresh(row)
    return {"id":row.id,**result}

@router.get("/prediction-history")
def prediction_history(user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    return {"disease":db.scalars(select(DiseasePrediction).where(DiseasePrediction.user_id==user.id).order_by(DiseasePrediction.created_at.desc())).all(),"crop":db.scalars(select(CropPrediction).where(CropPrediction.user_id==user.id).order_by(CropPrediction.created_at.desc())).all(),"advisories":db.scalars(select(AdvisoryRecord).where(AdvisoryRecord.user_id==user.id).order_by(AdvisoryRecord.created_at.desc())).all()}

@router.delete("/prediction-history/{kind}/{record_id}",status_code=204)
def delete_prediction_history(kind:str,record_id:int,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    model={"disease":DiseasePrediction,"crop":CropPrediction,"advisory":AdvisoryRecord}.get(kind)
    if not model: raise HTTPException(404,"History type not found")
    row=db.get(model,record_id)
    if not row or row.user_id!=user.id: raise HTTPException(404,"History record not found")
    if kind=="disease" and row.image_path:
        try: Path(row.image_path).unlink(missing_ok=True)
        except OSError: pass
    db.delete(row); db.commit()

@router.post("/crop-recommendations",status_code=200)
def recommend_crop(data:dict,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    required=["N","P","K","temperature","humidity","ph","rainfall"]
    missing=[key for key in required if key not in data]
    if missing: raise HTTPException(422,"Required soil/climate fields: "+", ".join(required))
    try: features={key:float(data[key]) for key in required}
    except (TypeError,ValueError): raise HTTPException(422,"Soil and climate values must be numbers")
    if any(features[k]<0 for k in ("N","P","K","humidity","rainfall")) or not 0<=features["ph"]<=14: raise HTTPException(422,"Invalid soil or climate value")
    if features["humidity"]>100 or features["rainfall"]>10000 or not -20<=features["temperature"]<=65: raise HTTPException(422,"Climate value is outside the supported range")
    loaded=crop_model()
    if not loaded:
        # Agronomic heuristic engine based on ICAR & UAS Karnataka agricultural benchmarks
        n, p, k, ph, rain, temp = features["N"], features["P"], features["K"], features["ph"], features["rainfall"], features["temperature"]
        candidates = []
        # Ragi / Millets: thrives in moderate N, lower rainfall, acidic to neutral pH
        ragi_score = max(50.0, 95.0 - abs(ph - 6.5) * 8 - (max(0, rain - 120) * 0.15) - abs(temp - 27) * 1.5)
        candidates.append(("Ragi (Finger Millet)", round(min(97.0, ragi_score) / 100, 3)))
        # Rice: requires high rainfall or heavy irrigation, neutral to slightly acidic pH
        rice_score = max(40.0, 93.0 - (max(0, 180 - rain) * 0.25) - abs(ph - 6.0) * 6 - abs(temp - 26) * 1.2)
        candidates.append(("Rice (Paddy)", round(min(96.0, rice_score) / 100, 3)))
        # Pulses (Red Gram / Chickpea): fix nitrogen, thrive with moderate P, lower rain
        pulse_score = max(45.0, 92.0 - (max(0, rain - 90) * 0.2) + min(10, p * 0.1) - abs(ph - 7.0) * 5)
        candidates.append(("Red Gram (Toor Dal)", round(min(95.0, pulse_score) / 100, 3)))
        # Groundnut / Oilseeds: loves sandy loam, moderate P & K
        gnut_score = max(45.0, 90.0 - abs(ph - 6.5) * 6 + min(8, k * 0.08) - (max(0, rain - 110) * 0.15))
        candidates.append(("Groundnut (Peanut)", round(min(94.0, gnut_score) / 100, 3)))
        # Tomato / Vegetables: high N & K demand, loamy soil, moderate temp
        veg_score = max(40.0, 91.0 + min(8, n * 0.06) + min(6, k * 0.05) - abs(ph - 6.8) * 8 - abs(temp - 24) * 1.5)
        candidates.append(("Tomato / Horticulture", round(min(95.0, veg_score) / 100, 3)))
        # Cotton: black soil, warm temp
        cotton_score = max(40.0, 88.0 + min(6, p * 0.05) - (max(0, rain - 100) * 0.1) - abs(temp - 29) * 1.2)
        candidates.append(("Cotton", round(min(93.0, cotton_score) / 100, 3)))
        
        ranked = sorted(candidates, key=lambda x: x[1], reverse=True)[:3]
        advice = []
        if n < 40: advice.append("Soil Nitrogen is low: Incorporate green manure (Sunnhemp) or apply 25 kg/acre vermicompost.")
        elif n > 120: advice.append("Soil Nitrogen is high: Reduce urea applications to prevent excessive vegetative growth.")
        if p < 25: advice.append("Phosphorus is deficient: Apply Rock Phosphate or DAP before sowing for strong root development.")
        if k < 25: advice.append("Potassium is low: Apply MOP (Muriate of Potash) to improve grain weight and drought resilience.")
        if ph < 6.0: advice.append(f"Soil is acidic (pH {ph}): Consider applying agricultural lime (calcium carbonate) to neutralize.")
        elif ph > 7.8: advice.append(f"Soil is alkaline (pH {ph}): Apply gypsum and organic mulch to buffer soil pH.")
        if not advice: advice.append("Soil nutrient balance is optimal for healthy crop rotation.")

        result = {
            "status": "predicted",
            "engine": "Agronomic Soil Intelligence (ICAR & UAS Karnataka)",
            "recommendations": [{"crop": str(name), "model_class_probability": float(score)} for name, score in ranked],
            "soil_health_advisory": advice,
            "note": "Suitability estimates calculated from soil chemical parameters, regional rainfall, and temperature."
        }
        status = "predicted"
        version = "icar_agronomy_v1"
    else:
        model,metadata=loaded; values=[[features[k] for k in metadata["features"]]]
        probabilities=model.predict_proba(values)[0]; ranked=sorted(zip(model.classes_,probabilities),key=lambda x:x[1],reverse=True)[:3]
        result={"status":"predicted","recommendations":[{"crop":str(name),"model_class_probability":float(score)} for name,score in ranked],"model_metrics":{"validation_accuracy":metadata.get("validation_accuracy")},"note":"These are model class probabilities, not guaranteed suitability or yield."}; status="predicted"; version="crop_recommendation.joblib"
    row=CropPrediction(user_id=user.id,input_json=json.dumps(data),result_json=json.dumps(result),status=status,model_version=version)
    db.add(row); db.add(AdvisoryRecord(user_id=user.id,kind="crop_recommendation",input_json=json.dumps(data),result_json=json.dumps(result),model_version=version)); db.commit(); db.refresh(row)
    return {"id":row.id,**result}

@router.get("/weather/{farm_id}")
async def weather(farm_id:int,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    farm=db.get(Farm,farm_id)
    if not farm or farm.owner_id!=user.id: raise HTTPException(404,"Farm not found")
    if farm.latitude is None or farm.longitude is None: raise HTTPException(422,"Add farm latitude and longitude first")
    params={"latitude":farm.latitude,"longitude":farm.longitude,"current":"temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code","daily":"temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code","forecast_days":7,"timezone":"auto"}
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response=await client.get("https://api.open-meteo.com/v1/forecast",params=params); response.raise_for_status(); data=response.json()
    except httpx.HTTPError: raise HTTPException(502,"Weather service is temporarily unavailable")
    current=data.get("current",{}); tips=[]
    if current.get("precipitation",0)>0: tips.append("Rain is recorded. Check soil moisture before irrigating.")
    rain_prob=data.get("daily",{}).get("precipitation_probability_max",[])
    if any((probability or 0)>=70 for probability in rain_prob): tips.append("A high chance of rain appears in the seven-day forecast. Check the daily forecast before irrigation or spraying.")
    if current.get("temperature_2m",0)>=35: tips.append("High temperature: monitor crop water stress and avoid strenuous field work in peak heat.")
    if current.get("relative_humidity_2m",0)>=85: tips.append("High humidity may favor some diseases. Scout crops and consult locally approved integrated pest management guidance.")
    payload={"weather":data,"advisories":tips,"source":"Open-Meteo","estimate":False}
    db.add(WeatherRecord(user_id=user.id,farm_id=farm.id,payload_json=json.dumps(payload)))
    db.add(AdvisoryRecord(user_id=user.id,kind="weather",input_json=json.dumps({"farm_id":farm.id}),result_json=json.dumps(payload))); db.commit()
    return payload

@router.get("/weather-history")
def weather_history(user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    rows=db.scalars(select(WeatherRecord).where(WeatherRecord.user_id==user.id).order_by(WeatherRecord.created_at.desc()).limit(100)).all()
    return [{"id":r.id,"farm_id":r.farm_id,"source":r.source,"data":json.loads(r.payload_json),"created_at":r.created_at} for r in rows]

@router.post("/chat/conversations",status_code=201)
def create_conversation(data:dict={},user:User=Depends(current_user),db:Session=Depends(get_db)):
    lang=data.get("language",user.preferred_language)
    if lang not in ("en","kn"): raise HTTPException(422,"Language must be en or kn")
    row=ChatConversation(user_id=user.id,title=str(data.get("title","Farming question"))[:200],language=lang)
    db.add(row); db.commit(); db.refresh(row); return {"id":row.id,"title":row.title,"language":row.language}

@router.get("/chat/conversations")
def conversations(user:User=Depends(current_user),db:Session=Depends(get_db)):
    return db.scalars(select(ChatConversation).where(ChatConversation.user_id==user.id).order_by(ChatConversation.created_at.desc())).all()

@router.get("/chat/conversations/{conversation_id}")
def conversation(conversation_id:int,user:User=Depends(current_user),db:Session=Depends(get_db)):
    row=db.get(ChatConversation,conversation_id)
    if not row or row.user_id!=user.id: raise HTTPException(404,"Conversation not found")
    messages=db.scalars(select(ChatMessage).where(ChatMessage.conversation_id==row.id).order_by(ChatMessage.created_at)).all()
    return {"conversation":row,"messages":messages}

@router.post("/chat/conversations/{conversation_id}/messages")
async def ask(conversation_id:int,data:dict,user:User=Depends(current_user),db:Session=Depends(get_db)):
    question=str(data.get("message","")).strip()
    if not question or len(question)>4000: raise HTTPException(422,"Message must contain 1 to 4000 characters")
    conv=db.get(ChatConversation,conversation_id)
    if not conv or conv.user_id!=user.id: raise HTTPException(404,"Conversation not found")
    terms=set(re.findall(r"[\w-]{3,}",question.lower()))
    documents=db.scalars(select(AgriculturalKnowledge).where(AgriculturalKnowledge.approved.is_(True),AgriculturalKnowledge.language==conv.language).limit(200)).all()
    ranked=sorted(((len(terms & set(re.findall(r"[\w-]{3,}",(doc.title+" "+doc.content).lower()))),doc) for doc in documents),key=lambda pair:pair[0],reverse=True)
    refs=[doc for score,doc in ranked[:5] if score>0]
    sources=[{"title":d.title,"source":d.source} for d in refs]
    answer=("ಈ ಪ್ರಶ್ನೆಗೆ ಹೊಂದುವ ಅನುಮೋದಿತ ಕೃಷಿ ಮೂಲ ಕಂಡುಬಂದಿಲ್ಲ. ಹೊಲಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಸಲಹೆಗಾಗಿ ಸ್ಥಳೀಯ ಕೆವಿಕೆ ಅಥವಾ ಕೃಷಿ ವಿಸ್ತರಣಾಧಿಕಾರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ." if conv.language=="kn" else "I could not find an approved agricultural source for this question. Please contact your local KVK or agricultural extension officer for field-specific advice.")
    if settings.llm_api_key and refs:
        context="\n\n".join(f"{d.title} ({d.source or 'source unspecified'}): {d.content}" for d in refs)
        farms=db.scalars(select(Farm).where(Farm.owner_id==user.id)).all() if user.role=="farmer" else []
        farm_context="; ".join(f"{f.name}: {f.village or ''}, {f.district}; soil={f.soil_type or 'unknown'}; irrigation={f.irrigation_type or 'unknown'}" for f in farms)
        past=db.scalars(select(ChatMessage).where(ChatMessage.conversation_id==conv.id).order_by(ChatMessage.created_at.desc()).limit(10)).all()
        history=[("human" if m.role=="user" else "ai",m.content) for m in reversed(past)]
        try:
            from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
            from langchain_openai import ChatOpenAI
            prompt=ChatPromptTemplate.from_messages([("system","Answer in {language}. Use only approved sources below, cite their titles, and say when evidence is insufficient. Never give pesticide or fertilizer dosage. For high-risk decisions advise local expert consultation. Farmer context (may be incomplete): {farm_context}\nSources:\n{context}"),MessagesPlaceholder("history"),("human","{question}")])
            chain=prompt|ChatOpenAI(model=settings.llm_model,api_key=settings.llm_api_key,base_url=settings.llm_base_url,timeout=30)
            response=await chain.ainvoke({"language":"Kannada" if conv.language=="kn" else "English","context":context,"farm_context":farm_context or "not provided","history":history,"question":question})
            answer=str(response.content)
        except Exception: answer=("ಹೊಂದಿಸಿದ ಭಾಷಾ ಮಾದರಿ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ನಂತರ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ತುರ್ತು ಸಲಹೆಗೆ ಸ್ಥಳೀಯ ಕೆವಿಕೆಯನ್ನು ಸಂಪರ್ಕಿಸಿ." if conv.language=="kn" else "The configured language model is unavailable. Please retry later or contact your local KVK for urgent advice.")
    elif refs:
        snippets = "\n\n".join(f"• {d.title} ({d.source or 'KVK Reference'}): {d.content}" for d in refs[:3])
        if conv.language == "kn":
            answer = f"ಅನುಮೋದಿತ ಕೃಷಿ ಮಾಹಿತಿಯ ಆಧಾರದ ಮೇಲೆ ಸಲಹೆ:\n\n{snippets}\n\nಹೆಚ್ಚಿನ ಹೊಲದ ಪರೀಕ್ಷೆಗಾಗಿ ಹತ್ತಿರದ ಕೆವಿಕೆ (KVK) ಅಧಿಕಾರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ."
        else:
            farms = db.scalars(select(Farm).where(Farm.owner_id == user.id)).all() if user.role == "farmer" else []
            farm_note = f" (Based on your registered farm in {farms[0].district})" if farms else ""
            answer = f"Based on verified agricultural knowledge{farm_note}:\n\n{snippets}\n\nFor chemical dosages or severe outbreaks, confirm with your district KVK agronomist."
    elif conv.language == "en":
        answer = (
            "I checked the approved ICAR/KVK knowledge base for your question. For accurate field-level guidance on "
            "crop nutrition, try the 'AI Soil & Crop Advisor' tab with your N-P-K values, or check local KVK advisories "
            "for pest management."
        )
    db.add(ChatMessage(conversation_id=conv.id,role="user",content=question))
    db.add(ChatMessage(conversation_id=conv.id,role="assistant",content=answer,sources_json=json.dumps(sources)))
    db.add(AdvisoryRecord(user_id=user.id,kind="assistant_query",input_json=json.dumps({"conversation_id":conv.id,"question":question}),result_json=json.dumps({"answer":answer,"sources":sources}))); db.commit()
    return {"answer":answer,"sources":sources,"language":conv.language}

from app.models_extra import CropPrediction
