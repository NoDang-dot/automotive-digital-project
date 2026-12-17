"""Run the canonical JavaScript TCO engine, persist its JSON, then cross-check with Python."""
from pathlib import Path
import subprocess, json, sys
ROOT=Path(__file__).resolve().parents[1]
subprocess.run(['node', str(ROOT/'scripts'/'generate-experimental.mjs')], cwd=ROOT, check=True)
data=json.loads((ROOT/'experimental_output.json').read_text(encoding='utf-8'))
sys.path.insert(0,str(ROOT/'model'))
from tco_engine import compare, sensitivity_analysis, PARAMS
py=compare(PARAMS['vehicles']['ice'],PARAMS['vehicles']['bev'],PARAMS['usage'])
checks={
 'ice_tco_abs_diff_vnd':abs(py['ice']['tcoNominal']-data['base']['ice']['tcoNominal']),
 'bev_tco_abs_diff_vnd':abs(py['bev']['tcoNominal']-data['base']['bev']['tcoNominal']),
 'ice_npv_abs_diff_vnd':abs(py['ice']['tcoNpv']-data['base']['ice']['tcoNpv']),
 'bev_npv_abs_diff_vnd':abs(py['bev']['tcoNpv']-data['base']['bev']['tcoNpv'])
}
print('\nPYTHON ↔ JAVASCRIPT CROSS-CHECK')
for k,v in checks.items(): print(f'{k}: {v:.8f}')
if max(checks.values()) >= 1:
    raise SystemExit('Cross-check failed: discrepancy >= 1 VND')
py_sensitivity=sensitivity_analysis(PARAMS)
js_sensitivity=data['sensitivity']
if len(py_sensitivity)!=len(js_sensitivity): raise SystemExit('Sensitivity length mismatch')
for py_item,js_item in zip(py_sensitivity,js_sensitivity):
    if py_item['key']!=js_item['key'] or abs(py_item['swing']-js_item['swing'])>=1:
        raise SystemExit(f"Sensitivity mismatch: {py_item['key']}")
print(f"sensitivity_rows: {len(py_sensitivity)} | max_swing_diff_vnd: {max(abs(a['swing']-b['swing']) for a,b in zip(py_sensitivity,js_sensitivity)):.8f}")
print('CROSS-CHECK PASS: TCO/NPV/sensitivity sai lệch < 1 VNĐ')
