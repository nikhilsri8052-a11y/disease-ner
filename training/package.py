"""Build ../model.pkl. Usage: python package.py DATA_DIR WEIGHTS_DIR"""
import io,pickle,re,sys
from pathlib import Path
from train import *
from seqeval.metrics import precision_score,recall_score
import onnxruntime as ort
R=Path(__file__).parent.parent
m=BiLSTMNERTagger(len(vocab)); m.load_state_dict(torch.load(O+'/ner.pt')); m.eval()
b=io.BytesIO(); torch.onnx.export(m,(torch.ones(1,9,dtype=torch.long),),b,input_names=['tokens'],output_names=['out'],dynamic_axes={'tokens':{1:'t'},'out':{1:'t'}},dynamo=False)
s=ort.InferenceSession(b.getvalue(),providers=['CPUExecutionProvider'])
te=enc(ds['test']); T,P=predict(m,te)
Q=[[id2tag[int(i)+1] for i in s.run(None,{'tokens':x[None].numpy()})[0][0,:,1:].argmax(1)] for x,_ in te]
print('sentences where torch and onnx differ',sum(p!=q for p,q in zip(P,Q)))
TOK=re.compile(r'[^\W_]+|[^\w\s]|_'); al=[t for d in ds.values() for t,_ in d]
print('website tokeniser reproduces dataset tokens',np.mean([TOK.findall(' '.join(t))==t for t in al]).round(4))
def ment(t,g):
    o=[]
    for w,x in zip(t,g):
        if x==1 or (x==2 and not o): o.append([w])
        elif x==2: o[-1].append(w)
    return [' '.join(TOK.findall(' '.join(q))).lower() for q in o]
known=Counter(n for d in ds.values() for t,g in d for n in ment(t,g)); print(known.most_common(6))
rate=[]
for d in ds.values():
    for i in range(0,len(d)-9,10):
        c=d[i:i+10]; rate.append(sum(len(ment(t,g)) for t,g in c)/sum(w.isalnum() for t,_ in c for w in t)*100)
edges=list(range(0,13)); print('passages',len(rate),'mean',np.mean(rate))
me=dict(n=len(te),rec=round(recall_score(T,Q)*100),prec=round(precision_score(T,Q)*100)); print(me)
pickle.dump(dict(onnx=b.getvalue(),vocab=vocab,known=dict(known),metrics=me,hist=dict(edges=edges,v=(np.histogram(np.minimum(rate,11.99),edges)[0]/len(rate)*100).round(2).tolist())),open(R/'model.pkl','wb'))
