from pathlib import Path
import json
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/'experimental_output.json').read_text(encoding='utf-8'))
OUT=ROOT/'docs'/'charts'; OUT.mkdir(parents=True,exist_ok=True)
plt.rcParams['font.family']=['DejaVu Sans']
plt.rcParams['axes.unicode_minus']=False

def save(fig,name):
    fig.tight_layout(); fig.savefig(OUT/name,dpi=300,bbox_inches='tight'); plt.close(fig)

# 1 TCO cost composition: positive cost components stack upward; resale is a separate negative bar.
labels={'upfront':'Đầu tư ban đầu','energy':'Năng lượng','maintenance':'Bảo dưỡng','tires':'Lốp','insurance':'Bảo hiểm','fixed':'Chi phí cố định','battery':'Thay pin','resale':'Giá trị thanh lý (trừ)'}
colors={'upfront':'#2C6E9B','energy':'#E28E2C','maintenance':'#5A9A68','tires':'#A65A4D','insurance':'#8A78B5','fixed':'#7B858C','battery':'#C2A33B','resale':'#D77CB8'}
fig,ax=plt.subplots(figsize=(10,6)); keys=['upfront','energy','maintenance','tires','insurance','fixed','battery']; x=np.arange(2); width=.48
for idx,kind in enumerate(('ice','bev')):
    comp=DATA['costComposition'][kind]; bottom=0
    for k in keys:
        val=comp.get(k,0)
        if val>0:
            ax.bar(idx,val/1e6,width,bottom=bottom/1e6,color=colors[k],label=labels[k] if idx==0 else None)
            bottom+=val
    resale=comp.get('resale',0)
    ax.bar(idx,resale/1e6,width,color=colors['resale'],label=labels['resale'] if idx==0 else None)
    net=bottom+resale
    ax.text(idx,bottom/1e6+8,f'TCO {net/1e6:,.1f} triệu',ha='center',fontsize=9)
ax.axhline(0,linewidth=1); ax.set_xticks(x,['Hyundai Accent 1.5 AT','VinFast VF 5 Plus']); ax.set_ylabel('Triệu VNĐ'); ax.set_title('Cơ cấu chi phí sở hữu – kịch bản cơ sở 5 năm')
ax.legend(loc='upper left',bbox_to_anchor=(1.01,1)); save(fig,'01_co_cau_tco.png')

# 2 cumulative operating cash balance and break-even
be=DATA['base']['breakEven']; yrs=[p['year'] for p in be['series']]; bal=[p['balance'] for p in be['series']]
fig,ax=plt.subplots(figsize=(9,5)); ax.plot(yrs,bal,marker='o'); ax.axhline(0,linewidth=1); ax.set_xlabel('Năm'); ax.set_ylabel('Chênh lệch lũy kế BEV − ICE (VNĐ)'); ax.set_title('Đường cong hoàn vốn vận hành – kịch bản cơ sở'); save(fig,'02_duong_cong_hoan_von.png')

# 3 cost per km
fig,ax=plt.subplots(figsize=(8,5)); names=['Chi phí năng lượng','TCO/km']; ice=[DATA['base']['ice']['energyPerKm'],DATA['base']['ice']['tcoPerKm']]; bev=[DATA['base']['bev']['energyPerKm'],DATA['base']['bev']['tcoPerKm']]
x=np.arange(2); w=.34; ax.bar(x-w/2,ice,w,label='Xe xăng'); ax.bar(x+w/2,bev,w,label='Xe điện'); ax.set_xticks(x,names); ax.set_ylabel('VNĐ/km'); ax.set_title('So sánh chi phí trên mỗi kilomet'); ax.legend(); save(fig,'03_chi_phi_moi_km.png')

# 4 sensitivity tornado
sens=DATA['sensitivity']; fig,ax=plt.subplots(figsize=(10,6)); names=[s['label'] for s in sens][::-1]; vals=[s['swing']/1e6 for s in sens][::-1]; ax.barh(names,vals); ax.set_xlabel('Biên độ thay đổi ΔTCO (triệu VNĐ)'); ax.set_title('Phân tích độ nhạy một biến (Swing)'); save(fig,'04_do_nhay_tornado.png')

# 5 CO2
em=DATA['emissions']; labels=['ICE – TTW','BEV – TTW','BEV – điện lưới (gián tiếp)']; values=[em['ice']['annualCo2Kg'],em['bev']['annualCo2Kg'],em['bev']['gridCo2Kg']]
fig,ax=plt.subplots(figsize=(9,5)); ax.bar(labels,values); ax.set_ylabel('kg CO₂/năm'); ax.set_title('Phát thải vận hành – phân biệt TTW và điện lưới'); ax.tick_params(axis='x',rotation=8); save(fig,'05_phat_thai_co2.png')

# 6 TCO by ownership year: legacy fixed residual vs extended age curve
rows=DATA['yearly10']; x=[r['year'] for r in rows]
fig,ax=plt.subplots(figsize=(10,6)); ax.plot(x,[r['original']['ice']/1e6 for r in rows],marker='o',label='ICE – tỷ lệ thanh lý cố định 55%'); ax.plot(x,[r['original']['bev']/1e6 for r in rows],marker='o',label='BEV – tỷ lệ thanh lý cố định 45%'); ax.plot(x,[r['ageCurve']['ice']/1e6 for r in rows],linestyle='--',label='ICE – đường cong tuổi xe'); ax.plot(x,[r['ageCurve']['bev']/1e6 for r in rows],linestyle='--',label='BEV – đường cong tuổi xe'); ax.set_xlabel('Thời gian sở hữu (năm)'); ax.set_ylabel('TCO (triệu VNĐ)'); ax.set_title('TCO theo thời gian sở hữu 1–10 năm'); ax.legend(); save(fig,'06_tco_theo_thoi_gian.png')

# 7 27-case heatmap by annual distance and energy price multipliers
m=DATA['matrix27']; fuel=[.8,1,1.2]; elec=[.8,1,1.2]; kms=[10000,15000,25000]
for km in kms:
    arr=np.array([[next(r['delta']/1e6 for r in m if r['kmPerYear']==km and r['fuelFactor']==f and r['electricityFactor']==e) for e in elec] for f in fuel])
    fig,ax=plt.subplots(figsize=(7,5)); im=ax.imshow(arr,aspect='auto'); ax.set_xticks(range(3),['−20%','Cơ sở','+20%']); ax.set_yticks(range(3),['−20%','Cơ sở','+20%']); ax.set_xlabel('Hệ số giá điện'); ax.set_ylabel('Hệ số giá xăng'); ax.set_title(f'Heatmap ΔTCO (BEV − ICE), {km:,} km/năm'); fig.colorbar(im,ax=ax,label='Triệu VNĐ'); save(fig,f'07_heatmap_{km}.png')
print(f'Đã xuất {len(list(OUT.glob("*.png")))} biểu đồ vào {OUT}')
