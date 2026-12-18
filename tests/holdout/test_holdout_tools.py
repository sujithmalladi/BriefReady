"""Infrastructure-only tests. Artificial labels below are NOT evaluation labels."""
import csv,json,shutil,tempfile,unittest
from pathlib import Path
from lock_labels import load_inputs,read_review,lock,parse_keys
from run_holdout import validate_lock
import benchmark_core as core
HERE=Path(__file__).resolve().parent
class TestTools(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup);self.root=Path(self.temp.name)
        for name in ('inputs.json','reviewer_template.csv','frozen_backend.json','benchmark_core.py','run_holdout.py'):shutil.copy(HERE/name,self.root/name)
        with (self.root/'reviewer_template.csv').open(encoding='utf-8-sig',newline='') as f:self.rows=list(csv.DictReader(f))
    def write_review(self,name,reason='Dummy infrastructure test',alter=None):
        rows=[dict(r) for r in self.rows]
        for r in rows:
            r['rationale']=reason
            if r['module']=='scope':r['gaps']=r['critical']='NONE'
            else:r['approve']='NO'
        if alter:alter(rows)
        p=self.root/name
        with p.open('w',encoding='utf-8-sig',newline='') as f:w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
        return p
    def test_inputs(self):
        cases=load_inputs(self.root);self.assertEqual(len(cases),30)
        self.assertTrue(all('gold' not in c and 'gold_gaps' not in c for c in cases))
    def test_blank_rejected(self):
        with self.assertRaises(ValueError):read_review(self.root/'reviewer_template.csv',load_inputs(self.root))
    def test_scope_validation(self):
        self.assertEqual(parse_keys('NONE',['scope']),[])
        with self.assertRaises(ValueError):parse_keys('scope;scope',['scope'])
        with self.assertRaises(ValueError):parse_keys('security',['scope'])
    def test_changed_inputs_rejected(self):
        p=self.write_review('a.csv',alter=lambda rows:rows[0].update(source='changed'))
        with self.assertRaises(ValueError):read_review(p,load_inputs(self.root))
    def test_same_file_rejected(self):
        a=self.write_review('a.csv')
        with self.assertRaises(ValueError):lock(self.root,a,a)
    def test_disagreement_requires_adjudication(self):
        a=self.write_review('a.csv');b=self.write_review('b.csv','Different dummy rationale',lambda rows:rows[0].update(approve='YES'))
        self.assertFalse(lock(self.root,a,b));self.assertFalse((self.root/'cases.json').exists())
        d=self.write_review('d.csv','Dummy adjudication')
        self.assertTrue(lock(self.root,a,b,d));self.assertEqual(len(validate_lock(self.root)),30)
    def test_lock_and_tamper(self):
        a=self.write_review('a.csv');b=self.write_review('b.csv','Independent dummy reason')
        self.assertTrue(lock(self.root,a,b));self.assertEqual(len(validate_lock(self.root)),30)
        with self.assertRaises(ValueError):lock(self.root,a,b)
        p=self.root/'cases.json';p.write_text(p.read_text()+' ')
        with self.assertRaises(ValueError):validate_lock(self.root)
    def test_summary_dynamic_counts(self):
        a=self.write_review('a.csv');b=self.write_review('b.csv','Different dummy reason')
        lock(self.root,a,b);cases=validate_lock(self.root);original=core.read_cases;self.addCleanup(setattr,core,'read_cases',original);core.read_cases=lambda:cases
        out=self.root/'results';out.mkdir();c=cases[0]
        core.append(out/'r3.jsonl',dict(id=c['id'],system='r3',module='evidence',status='ok',elapsed_ms=1,provider_attempts=0,result=dict(prediction=False)))
        core.summarize(out);s=json.loads((out/'summary.json').read_text());self.assertEqual(s['per_system']['r3']['evidence']['total'],10);self.assertEqual(s['per_system']['r3']['scope']['total'],10);self.assertEqual(s['per_system']['r3']['clarify']['total'],10)
if __name__=='__main__':unittest.main()
