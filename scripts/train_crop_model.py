"""Train a crop classifier from a trusted CSV dataset.

Expected columns: N, P, K, temperature, humidity, ph, rainfall, label.
Example: python scripts/train_crop_model.py dataset/crop_recommendation.csv
"""
import json, sys
from pathlib import Path
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split

FEATURES=["N","P","K","temperature","humidity","ph","rainfall"]
if len(sys.argv)<2: raise SystemExit("Usage: python scripts/train_crop_model.py path/to/crop_recommendation.csv")
source=Path(sys.argv[1]); data=pd.read_csv(source)
required=FEATURES+["label"]
missing=set(required)-set(data.columns)
if missing: raise SystemExit(f"Missing CSV columns: {', '.join(sorted(missing))}")
data=data.dropna(subset=required)
X_train,X_val,y_train,y_val=train_test_split(data[FEATURES],data["label"].astype(str),test_size=.2,random_state=42,stratify=data["label"])
model=RandomForestClassifier(n_estimators=400,min_samples_leaf=2,class_weight="balanced",random_state=42,n_jobs=-1)
model.fit(X_train,y_train); pred=model.predict(X_val)
report=classification_report(y_val,pred,output_dict=True,zero_division=0)
out=Path("trained_models"); out.mkdir(exist_ok=True)
joblib.dump(model,out/"crop_recommendation.joblib")
metadata={"task":"crop_recommendation","dataset":source.name,"features":FEATURES,"validation_accuracy":accuracy_score(y_val,pred),"validation_report":report,"samples":len(data),"evaluated":True}
(out/"crop_recommendation.json").write_text(json.dumps(metadata,indent=2),encoding="utf-8")
print(json.dumps(metadata,indent=2))
