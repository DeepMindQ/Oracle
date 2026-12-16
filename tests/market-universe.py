import copy
import datetime
import json
import pathlib
import shutil
import sys
import tempfile
import unittest

ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"tools"))
from market_universe import validate,checked_changes,load,BASE,LEDGER,COMP,REG,BACKLOG,PROFILE,parse_asset,copy_research_inputs

class MarketUniverse(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root=pathlib.Path(self.temp.name)
        copy_research_inputs(ROOT,self.root)
        self.day=datetime.date.today().isoformat()
    def candidate(self,suffix):
        host="ae07-fixture-"+suffix+".example.com"
        url="https://"+host
        field=lambda value:dict(value=value,source=url,date=self.day,kind="Synthetic test fixture; never production",dateType="accessed")
        return dict(company=dict(id="ae07-fixture-"+suffix,n="AE07 Fixture "+suffix,ind="industrial",sub="Synthetic test only",seg="ICP",city="Toronto",size="100-500",hq="Canada",conf="low",tech=1,web=host,note=None,swept=self.day,oracle=dict(market="Canada",segment="nonIT",headcountMin=101,headcountMax=250,revenueMinUSD=20000000,revenueMaxUSD=50000000,relevance="netsuite-existing",services=["S02"],offshore="unknown",evidence={k:field("Synthetic "+k) for k in ("market","core","headcount","technology","revenue")})),
                    evidence=dict(route="direct-discovery",ownership="unknown",offshore="unknown",headcount=None,eligibility="unconfirmed",identitySource=url,marketSource=url,relevanceSource=url,identity="Synthetic identity",marketPresence="Synthetic location",commercialRationale="Test expansion only",limitations="Synthetic fixture; no customer intent",observed=self.day),
                    fields=dict(overview=field("Synthetic entity"),business=field("Synthetic operations"),locations=field("Synthetic UAE presence")))
    def apply(self,candidate):
        changes=checked_changes(self.root,candidate)
        for path,content in changes.items():(self.root/path).write_text(content,encoding="utf-8")
    def test_growth_and_retained_evidence(self):
        before=validate(self.root)
        baseline=load(self.root,BASE)
        oldcompanies=load(self.root,COMP)
        oldprofiles=load(self.root,PROFILE)
        oldbacklog=load(self.root,BACKLOG)
        oldreg=load(self.root,REG)
        signal_prefix=(self.root/"data/signals.js").read_text().split("window.SEED_META = ",1)[0]
        for suffix in ("alpha","beta","gamma"):
            self.apply(self.candidate(suffix))
        after=validate(self.root)
        self.assertEqual(after["current"],before["current"]+3)
        self.assertEqual(after["original"],878)
        self.assertEqual(after["admitted"],before["admitted"]+3)
        self.assertEqual(load(self.root,BASE),baseline)
        byid={c["id"]:c for c in load(self.root,COMP)}
        self.assertTrue(all(byid[c["id"]]==c for c in oldcompanies))
        self.assertTrue(all(load(self.root,PROFILE)["accounts"][k]==v for k,v in oldprofiles["accounts"].items()))
        self.assertEqual(load(self.root,PROFILE)["signals"],oldprofiles["signals"])
        self.assertEqual(load(self.root,BACKLOG)["priority500"],oldbacklog["priority500"])
        self.assertEqual(load(self.root,BACKLOG)["unresearched"],oldbacklog["unresearched"])
        newreg={r["id"]:r for r in load(self.root,REG)["accounts"]}
        self.assertTrue(all(newreg[r["id"]]==r for r in oldreg["accounts"]))
        self.assertEqual((self.root/"data/signals.js").read_text().split("window.SEED_META = ",1)[0],signal_prefix)
        self.assertEqual(parse_asset(self.root,"data/signals.js","SEED_META")["total"],after["current"])
        self.assertIn("ae07-fixture-gamma",{x["id"] for x in parse_asset(self.root,"data/companies.js","SEED_COMPANIES")})
        self.assertEqual(load(self.root,PROFILE),parse_asset(self.root,"data/account-research.js","ORACLE_INTEL_RESEARCH"))
    def test_reject_duplicates_and_unverified_entries(self):
        a=self.candidate("alpha")
        self.apply(a)
        cases=[]
        cases.append(a)
        b=self.candidate("beta");b["company"]["n"]=a["company"]["n"]+" LLC";cases.append(b)
        b=self.candidate("beta");b["company"]["web"]=a["company"]["web"];cases.append(b)
        b=self.candidate("beta");b["evidence"]["identitySource"]="";cases.append(b)
        b=self.candidate("beta");b["fields"].pop("locations");cases.append(b)
        b=self.candidate("beta");b["evidence"]["eligibility"]="qualified";cases.append(b)
        b=self.candidate("beta");b["company"]["ind"]="gov";cases.append(b)
        b=self.candidate("beta");b["evidence"]["headcount"]=10000;cases.append(b)
        b=self.candidate("beta");b["evidence"]["offshore"]="no";cases.append(b)
        b=self.candidate("beta");b["company"]["ind"]="it";cases.append(b)
        b=self.candidate("beta");b["company"]["oracle"]["market"]="Unapproved market";cases.append(b)
        b=self.candidate("beta");b["company"]["oracle"]["headcountMax"]=1501;cases.append(b)
        b=self.candidate("beta");b["company"]["oracle"]["evidence"].pop("technology");cases.append(b)
        b=self.candidate("beta");b["company"]["oracle"]["evidence"].pop("revenue");cases.append(b)
        b=self.candidate("beta");b["company"]["oracle"]["revenueMinUSD"]=-1;cases.append(b)
        b=self.candidate("beta");b["company"]["oracle"]["relevance"]="erp-migration";cases.append(b)
        for b in cases:
            with self.subTest(candidate=b):
                with self.assertRaises(ValueError):checked_changes(self.root,b)
        self.assertEqual(validate(self.root)["admitted"],len(load(ROOT,LEDGER)["accounts"])+1)
    def test_admit_unknown_revenue(self):
        c=self.candidate('unknown-revenue'); o=c['company']['oracle']; o.pop('revenueMinUSD'); o.pop('revenueMaxUSD'); o['evidence'].pop('revenue'); self.apply(c); self.assertIn(c['company']['id'],load(self.root,LEDGER)['accounts'])
    def test_reject_baseline_removal_and_stale_assets(self):
        companies=load(self.root,COMP)
        (self.root/COMP).write_text(json.dumps(companies[1:]))
        with self.assertRaises(ValueError):validate(self.root)
        (self.root/COMP).write_text(json.dumps(companies))
        reg=load(self.root,REG);reg["scope"]-=1
        (self.root/REG).write_text(json.dumps(reg))
        with self.assertRaises(ValueError):validate(self.root)

if __name__=="__main__":unittest.main()
