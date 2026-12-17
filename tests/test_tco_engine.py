import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'model'))
from tco_engine import PARAMS, compare, compute_vehicle, emissions

class TcoPythonCrosscheck(unittest.TestCase):
    def test_5_year_base_matches_saved_tv4(self):
        r=compare(PARAMS['vehicles']['ice'],PARAMS['vehicles']['bev'],PARAMS['usage'])
        self.assertAlmostEqual(r['ice']['tcoNominal'],566587748,delta=1)
        self.assertAlmostEqual(r['bev']['tcoNominal'],485759843,delta=1)
    def test_3_and_8_year_checkpoints(self):
        p=PARAMS; u=p['usage']; i=p['vehicles']['ice']; b=p['vehicles']['bev']
        r3=compare(i,b,{**u,'years':3},years=3)
        r8=compare(i,b,{**u,'years':8},years=8)
        self.assertAlmostEqual(r3['ice']['tcoNominal'],456760546,delta=1)
        self.assertAlmostEqual(r8['bev']['tcoNominal'],741997951,delta=1)
    def test_ttw_and_grid_are_separate(self):
        p=PARAMS
        ice=emissions(p['vehicles']['ice'],'ice',p['usage'])
        bev=emissions(p['vehicles']['bev'],'bev',p['usage'])
        self.assertGreater(ice['annualCo2Kg'],0)
        self.assertEqual(bev['annualCo2Kg'],0)
        self.assertGreater(bev['gridCo2Kg'],0)
    def test_annual_distance_zero_rejected(self):
        with self.assertRaises(ValueError): compare(PARAMS['vehicles']['ice'],PARAMS['vehicles']['bev'],{**PARAMS['usage'],'kmPerYear':0})
    def test_discount_zero_equals_nominal(self):
        p=PARAMS; r=compare(p['vehicles']['ice'],p['vehicles']['bev'],{**p['usage'],'discountRate':0})
        self.assertAlmostEqual(r['ice']['tcoNominal'],r['ice']['tcoNpv'],places=6)

    def test_sensitivity_swing_checkpoints(self):
        from tco_engine import sensitivity_analysis
        s=sensitivity_analysis(PARAMS)
        self.assertAlmostEqual(s[0]['swing'],105800000,delta=1)
        self.assertAlmostEqual(s[1]['swing'],97800000,delta=1)

if __name__=='__main__': unittest.main(verbosity=2)
