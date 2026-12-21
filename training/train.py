import sys,time,pickle,random,numpy as np,pandas as pd,torch,torch.nn as nn
from collections import Counter
from torch.nn.utils.rnn import pad_sequence
from seqeval.metrics import classification_report,f1_score
D,O=sys.argv[1],sys.argv[2]
ds={s:[(list(t),list(g)) for t,g in zip(d.tokens,d.ner_tags) if len(t)] for s in('train','validation','test') for d in[pd.read_parquet(f'{D}/{s}.parquet')]}
c=Counter(w.lower() for t,_ in ds['train'] for w in t)
vocab={'<PAD>':0,'<UNK>':1}
for w,f in c.items():
    if f>=2: vocab[w]=len(vocab)
id2tag={0:'<PAD>',1:'O',2:'B-Disease',3:'I-Disease'}
enc=lambda d:[(torch.tensor([vocab.get(w.lower(),1) for w in t]),torch.tensor([int(x)+1 for x in g])) for t,g in d]
class BiLSTMNERTagger(nn.Module):
    def __init__(s,v,e=64,h=64,n=4,p=.3):
        super().__init__(); s.embedding=nn.Embedding(v,e,padding_idx=0); s.dropout=nn.Dropout(p)
        s.bilstm=nn.LSTM(e,h,bidirectional=True,batch_first=True); s.classifier=nn.Linear(2*h,n)
    def forward(s,x): return s.classifier(s.dropout(s.bilstm(s.dropout(s.embedding(x)))[0]))
def predict(m,d):
    m.eval(); T,P=[],[]
    with torch.no_grad():
        for x,y in d:                      # one sentence at a time, as the website does
            l=m(x[None])[0]; l[:,0]=-1e9
            T.append([id2tag[i] for i in y.tolist()]); P.append([id2tag[i] for i in l.argmax(1).tolist()])
    return T,P
if __name__=='__main__':
    torch.set_num_threads(4); torch.manual_seed(42); random.seed(42)
    tr,va,te=(enc(ds[s]) for s in('train','validation','test')); print(len(vocab),len(tr),len(va),len(te))
    m=BiLSTMNERTagger(len(vocab)); opt=torch.optim.Adam(m.parameters(),lr=2e-3); crit=nn.CrossEntropyLoss(ignore_index=0); best=0; t0=time.time()
    for e in range(1,16):
        m.train(); random.shuffle(tr)
        for i in range(0,len(tr),32):
            x,y=(pad_sequence(z,batch_first=True) for z in zip(*tr[i:i+32])); opt.zero_grad(); crit(m(x).reshape(-1,4),y.reshape(-1)).backward(); opt.step()
        f=f1_score(*predict(m,va)); print(e,f'valF1 {f:.4f} {time.time()-t0:.0f}s',flush=True)
        if f>best: best=f; torch.save(m.state_dict(),O+'/ner.pt')
    m.load_state_dict(torch.load(O+'/ner.pt')); print(classification_report(*predict(m,te),digits=4)); print('DONE')
