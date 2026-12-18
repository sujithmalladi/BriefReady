import unittest
from run_benchmark import read_cases,binary_metrics,scope_metrics,benchmark_daily_cap
class MetricsTests(unittest.TestCase):
    def test_dataset(self):
        rows=read_cases()
        for mod in ('evidence','scope','clarify'):
            cases=[c for c in rows if c['module']==mod]
            self.assertEqual(len(cases),20)
            if mod!='scope': self.assertEqual(sum(c['gold'] for c in cases),10)
            else:
                for c in cases:
                    self.assertLessEqual(set(c['gold_critical']),set(c['gold_gaps']))
                    self.assertLessEqual(set(c['gold_gaps']),set(c['decision_keys']))
    def test_binary(self):
        cs=[{'id':str(i),'gold':v} for i,v in enumerate([True,True,False,False,True])]
        rows={str(i):{'status':'ok','result':{'prediction':v}} for i,v in enumerate([True,False,True,False])}
        rows['4']={'status':'service_failure','result':{'prediction':False}}
        m=binary_metrics(cs,rows)
        self.assertEqual((m['tp'],m['fp'],m['tn'],m['fn'],m['scored']),(1,1,1,1,4))
        self.assertEqual(m['f1'],.5)
    def test_scope(self):
        cs=[{'id':'a','gold_gaps':['budget','design'],'gold_critical':['budget']}]
        rows={'a':{'status':'ok','result':{'ranked':['design','budget'],'critical':['budget']}}}
        m=scope_metrics(cs,rows)
        self.assertEqual(m['gap_recall'],1)
        self.assertEqual(m['critical_recall'],1)
        self.assertAlmostEqual(m['ndcg_at_3'],.6309,places=4)
    def test_empty_is_not_perfect(self):
        self.assertIsNone(binary_metrics([], {})['f1'])
        self.assertIsNone(scope_metrics([], {})['ndcg_at_3'])
class QuotaTests(unittest.TestCase):
    def test_default_preserves_30_cap(self):
        self.assertEqual(benchmark_daily_cap(None, 30), 30)
        self.assertEqual(benchmark_daily_cap(None, 90), 30)
    def test_default_respects_smaller_application_cap(self):
        self.assertEqual(benchmark_daily_cap(None, 10), 10)
    def test_explicit_experiment_cap(self):
        self.assertEqual(benchmark_daily_cap(80, 30), 80)
        self.assertEqual(benchmark_daily_cap(90, 30), 90)
    def test_reject_invalid_caps(self):
        for cap in (0, -1, 101):
            with self.subTest(cap=cap), self.assertRaises(ValueError):
                benchmark_daily_cap(cap, 30)
if __name__=='__main__': unittest.main()
