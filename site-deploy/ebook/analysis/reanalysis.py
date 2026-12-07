import pandas as pd, numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from scipy.stats import chi2, norm
m=pd.read_csv('P5_membership_churn.csv'); y=m.churned_next_3m.values
ctrl=pd.get_dummies(m[['age_group','region_type']],drop_first=True).astype(float)
for c in ['membership_months','categories_used','uses_eats','uses_play','has_competitor_membership']: ctrl[c]=m[c].astype(float)
def ll(X):
    Z=StandardScaler().fit_transform(X); mod=LogisticRegression(C=1e8,max_iter=20000).fit(Z,y)
    p=np.clip(mod.predict_proba(Z)[:,1],1e-12,1-1e-12); return (y*np.log(p)+(1-y)*np.log(1-p)).sum(), mod
d=m.delay_experiences_3m
# ---- 1. 비선형성 ----
lin=ctrl.assign(delay=d.clip(upper=4).astype(float))  # 범주형과 동일하게 4회+ 묶음(중첩 모형)
cat=ctrl.copy()
for k in (1,2,3,4): cat[f'd{k}']=(d.clip(upper=4)==k).astype(float)
ll0,_=ll(ctrl);ll1,_=ll(lin);ll2,_=ll(cat)
lr=max(2*(ll2-ll1),0);print('[1] 선형 vs 범주형(0/1/2/3/4+) LR=%.2f df=3 p=%.4f'%(lr,chi2.sf(lr,3)))
# 범주별 OR(0회 대비) 비표준화 적합
X=cat.copy();mod=LogisticRegression(C=1e8,max_iter=20000).fit(X,y)
cols=list(X.columns);print('    범주별 조정 OR(0회 대비):',{k:round(float(np.exp(mod.coef_[0][cols.index(k)])),2) for k in ['d1','d2','d3','d4']})
mod=LogisticRegression(C=1e8,max_iter=20000).fit(lin,y);print('    선형 OR(+1회) %.3f'%np.exp(mod.coef_[0][list(lin.columns).index('delay')]))
# 선형 예측 vs 실제 (조정 확률)
for k in range(5):
    s=d.clip(upper=4)==k
    pl=LogisticRegression(C=1e8,max_iter=20000).fit(lin,y).predict_proba(lin[s])[:,1].mean()
    pc=LogisticRegression(C=1e8,max_iter=20000).fit(cat,y).predict_proba(cat[s])[:,1].mean()
    print('    %d회: 실제 %.1f%% | 선형모형 %.1f%% | 범주형모형 %.1f%% (n=%d)'%(k,y[s].mean()*100,pl*100,pc*100,s.sum()))
# ---- 2. 경쟁사 교호작용 ----
comp=m.has_competitor_membership
a=m[(comp==1)&(d>=2)];b=m[(comp==0)&(d>=2)]
p1,p2,n1,n2=a.churned_next_3m.mean(),b.churned_next_3m.mean(),len(a),len(b)
pp=(a.churned_next_3m.sum()+b.churned_next_3m.sum())/(n1+n2);z=(p1-p2)/np.sqrt(pp*(1-pp)*(1/n1+1/n2))
se=np.sqrt(p1*(1-p1)/n1+p2*(1-p2)/n2)
print('\n[2] 지연2회+ 해지율 경쟁사 보유 %.2f%%(n=%d) vs 미보유 %.2f%%(n=%d) 차 %.2fp, 95%%CI [%.1f, %.1f]p, z=%.2f p=%.2g'%(p1*100,n1,p2*100,n2,(p1-p2)*100,(p1-p2-1.96*se)*100,(p1-p2+1.96*se)*100,z,2*norm.sf(abs(z))))
base=ctrl.drop(columns=['has_competitor_membership']).assign(comp=comp.astype(float),delay=d.astype(float))
ll_a,_=ll(base);inter=base.assign(inter=base.comp*base.delay);ll_b,mod_i=ll(inter);lr=max(2*(ll_b-ll_a),0)
print('    교호항(지연×경쟁사) LR=%.2f df=1 p=%.4f'%(lr,chi2.sf(lr,1)))
mod=LogisticRegression(C=1e8,max_iter=20000).fit(inter,y);cc=list(inter.columns)
bd,bi=mod.coef_[0][cc.index('delay')],mod.coef_[0][cc.index('inter')]
print('    지연 +1회 OR: 미보유 %.2f, 보유 %.2f'%(np.exp(bd),np.exp(bd+bi)))
# ---- 3. 쿠폰 층화 + IPW ----
m['hi']=(m.coupon_received_3m_krw>=15000).astype(int)
m['tier']=pd.qcut(m.days_since_last_order,3,labels=['최근구매','중간','이탈징후큼'])
pre=pd.get_dummies(m[['age_group','region_type']],drop_first=True).astype(float)
for c in ['membership_months','monthly_orders','avg_order_value_krw','categories_used','uses_eats','uses_play','delay_experiences_3m','returns_3m','cs_contacts_3m','days_since_last_order','has_competitor_membership']: pre[c]=m[c].astype(float)
Z=StandardScaler().fit_transform(pre);rng=np.random.default_rng(42)
def ipw(idx):
    ps=LogisticRegression(C=1,max_iter=5000).fit(Z[idx],m.hi.values[idx]).predict_proba(Z[idx])[:,1];ps=np.clip(ps,.05,.95)
    t=m.hi.values[idx];yy=y[idx];w=np.where(t==1,1/ps,1/(1-ps))
    return (w*yy)[t==1].sum()/w[t==1].sum()-(w*yy)[t==0].sum()/w[t==0].sum()
print('\n[3] 쿠폰 1.5만원 이상 vs 미만 (경과일 3분위 층화 / 조정 후)')
print('    경과일 구간(분위):',{t:(int(g.days_since_last_order.min()),int(g.days_since_last_order.max())) for t,g in m.groupby('tier',observed=True)})
for tier,g in m.groupby('tier',observed=True):
    idx=np.where(m.tier==tier)[0];raw=g[g.hi==1].churned_next_3m.mean()-g[g.hi==0].churned_next_3m.mean()
    est=ipw(idx);bs=[ipw(rng.choice(idx,len(idx))) for _ in range(150)]
    print('    %-6s n=%d 단순차 %.2fp | IPW 보정차 %.2fp 95%%CI [%.1f, %.1f]p'%(tier,len(idx),raw*100,est*100,np.percentile(bs,2.5)*100,np.percentile(bs,97.5)*100))
