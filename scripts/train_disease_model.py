"""Train a MobileNetV2 classifier from an ImageFolder dataset (one class per directory).

Use a legally obtained, labeled crop disease dataset. No model/data is bundled.
Example: python scripts/train_disease_model.py dataset/PlantVillage
"""
import json, sys
from pathlib import Path
import tensorflow as tf

if len(sys.argv)<2: raise SystemExit("Usage: python scripts/train_disease_model.py path/to/image-folder-dataset")
source=Path(sys.argv[1]); size=(224,224); batch=32
train=tf.keras.utils.image_dataset_from_directory(source,validation_split=.2,subset="training",seed=31,image_size=size,batch_size=batch)
valid=tf.keras.utils.image_dataset_from_directory(source,validation_split=.2,subset="validation",seed=31,image_size=size,batch_size=batch)
labels=train.class_names; normal=tf.keras.layers.Rescaling(1./127.5,offset=-1)
base=tf.keras.applications.MobileNetV2(input_shape=(*size,3),include_top=False,weights="imagenet"); base.trainable=False
inputs=tf.keras.Input(shape=(*size,3)); x=normal(inputs); x=base(x,training=False); x=tf.keras.layers.GlobalAveragePooling2D()(x); x=tf.keras.layers.Dropout(.2)(x); outputs=tf.keras.layers.Dense(len(labels),activation="softmax")(x)
model=tf.keras.Model(inputs,outputs); model.compile(optimizer="adam",loss="sparse_categorical_crossentropy",metrics=["accuracy"])
model.fit(train,validation_data=valid,epochs=12,callbacks=[tf.keras.callbacks.EarlyStopping(patience=3,restore_best_weights=True)])
metrics=model.evaluate(valid,return_dict=True); out=Path("trained_models"); out.mkdir(exist_ok=True)
model.save(out/"disease_classifier.keras")
(out/"disease_classifier.json").write_text(json.dumps({"labels":labels,"metrics":metrics,"input_size":size,"dataset":source.name,"evaluated":True},indent=2),encoding="utf-8")
print(json.dumps({"labels":labels,"metrics":metrics},indent=2))
