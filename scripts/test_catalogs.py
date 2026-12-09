"""Offline smoke tests for scheduled jobs. Never write into the checkout."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import build_loadout_catalog as equipment
import build_drop_database as drops
from catalog_io import check_counts


class CatalogChecks(unittest.TestCase):
    def test_protect_partial_feeds(self):
        with self.assertRaises(ValueError):
            check_counts({'a': 100, 'b': 900}, {'a': 80, 'b': 920})
        with self.assertRaises(ValueError):
            check_counts({'a': 100}, {'a': 92})

    def test_equipment_noop(self):
        fixture = json.loads(equipment.TARGET.read_bytes())
        fixture['updated_at'] = '2020-01-01T00:00:00Z'
        with TemporaryDirectory() as directory:
            path = Path(directory) / 'catalog.json'
            original = json.dumps(fixture).encode()
            path.write_bytes(original)
            with patch.object(equipment, 'TARGET', path), patch.object(equipment, 'download_category', return_value=[]), patch.object(equipment, 'group_families', side_effect=lambda items, key: fixture['categories'][key]):
                equipment.main()
                self.assertEqual(original, path.read_bytes())
                fixture['categories']['primary'][0]['name'] += ' changed'
                equipment.main()
                self.assertNotEqual(original, path.read_bytes())

    def test_drop_noop(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / 'drops.json'
            original = drops.OUTPUT.read_bytes()
            path.write_bytes(original)
            data = json.loads(original)
            data['source_hash'] = 'cosmetic-change'
            with patch.object(drops, 'OUTPUT', path), patch.object(drops, 'download', return_value=b'html'), patch.object(drops, 'convert', return_value=data):
                drops.main()
                self.assertEqual(original, path.read_bytes())
                data['source_date'] = '2099-01-01'
                drops.main()
                self.assertEqual(json.loads(path.read_bytes())['source_date'], data['source_date'])


if __name__ == '__main__':
    unittest.main()
