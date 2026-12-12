import unittest
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent / "pipeline"))
from run_pipeline import get_category

class TestCategoryBoundaries(unittest.TestCase):
    def setUp(self):
        self.thresholds = { "safe_max": 70, "semi_critical_max": 90, "critical_max": 100 }

    def test_boundaries(self):
        self.assertEqual(get_category(70.0, self.thresholds), "Safe")
        self.assertEqual(get_category(70.01, self.thresholds), "Semi-Critical")
        self.assertEqual(get_category(90.0, self.thresholds), "Semi-Critical")
        self.assertEqual(get_category(90.01, self.thresholds), "Critical")
        self.assertEqual(get_category(100.0, self.thresholds), "Critical")
        self.assertEqual(get_category(100.01, self.thresholds), "Over-Exploited")

if __name__ == '__main__':
    unittest.main()