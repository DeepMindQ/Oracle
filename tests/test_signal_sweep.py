import unittest,tempfile,pathlib,json,sys
from unittest.mock import patch
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
import fetch_signals as s
class SweepTests(unittest.TestCase):
    def test_reject_non_rss(self):
        for payload in ["<html></html>","<rss></rss>","bad"]:
            with self.assertRaises(ValueError): s.parse_items(payload,{"id":"example","n":"Example Corp"})
    def test_failure_preserves_history(self):
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d);old={"signals":[{"cid":"example","d":"2020-01-01","type":"dt","h":"Example ERP","u":"https://example.org/erp"}]}
            (p/"signals.auto.json").write_text(json.dumps(old))
            company={"id":"example","n":"Example Corp","size":"100-500","ind":"industrial"}
            with patch.object(s,"DATA",d),patch.object(s,"load_companies",return_value=[company]),patch.object(s,"fetch_rss",side_effect=OSError("network")),patch.object(s.time,"sleep"):
                s.main()
            self.assertEqual(json.loads((p/"signals.auto.json").read_text()),old)
            h=json.loads((p/"sweep-health.json").read_text());self.assertEqual(h["status"],"failed");self.assertEqual(h["providers"]["google"]["errors"],1);self.assertEqual(h["providers"]["bing"]["errors"],1)
            with patch.object(s,"DATA",d),patch.object(s,"load_companies",return_value=[company]),patch.object(s,"fetch_rss",return_value="<rss><channel></channel></rss>"),patch.object(s.time,"sleep"):
                s.main()
            h=json.loads((p/"sweep-health.json").read_text());self.assertEqual(h["status"],"success");self.assertEqual(h["providers"]["google"]["successful"],1);self.assertEqual(json.loads((p/"signals.auto.json").read_text())["signals"],old["signals"])
if __name__=="__main__": unittest.main()
