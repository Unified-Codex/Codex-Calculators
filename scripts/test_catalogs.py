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

    def test_live_table_shapes(self):
        def parse(group, text):
            table = drops.BeautifulSoup('<table>'+text+'</table>', 'html.parser').table
            return drops.parse_table(group, 'Resource Drops by Source', table)
        enemy = parse('Enemy Drops', """
            <tr><th>Scyto Raknoid</th><th>Resource Drop Chance: 20.00%</th></tr>
            <tr><td>Calda Toroid</td><td>Very Common (100%)</td></tr>
            <tr><td>Bad data</td><td>Rare (102%)</td></tr>""")
        self.assertEqual(enemy, [['Enemy Drops', 'Scyto Raknoid', '', 'Calda Toroid',
                                 100, 'Very Common', 20, 'Resource']])
        rows = parse('Bounties', """
            <tr><th>Isolation Vault</th></tr><tr><th>Rotation B</th></tr>
            <tr><th>Final Stage</th></tr><tr><td>Relic</td><td>Rare (2.5%)</td></tr>
            <tr><th>Arcana Isolation Vault</th></tr><tr><th>Stage 1</th></tr>
            <tr><td>Reward</td><td>Common (30%)</td></tr>""")
        self.assertEqual([row[2] for row in rows], ['Rotation B · Final Stage', 'Stage 1'])

    def test_equipment_parser(self):
        import datetime
        names = ['Pangolin Sword','Pangolin Prime','Pangolin Blueprint','Later']
        raw = [dict(name=name, uniqueName='/Lotus/'+name) for name in names]
        raw[-1]['releaseDate'] = '2099-01-01'
        rows = equipment.clean(raw, 'melee', datetime.date(2026,12,9))
        result = equipment.group_families(rows, 'melee')
        self.assertEqual([(item['name'],item['aliases']) for item in result],
                         [('Pangolin Sword',['Pangolin Prime'])])

        primaries = [dict(name=n, uniqueName='/Lotus/'+n, type=t) for n,t in
                     [('Sirocco','Pistol'),('Test Amp','Amp'),('Vinquibus','Rifle')]]
        allowed = equipment.clean(primaries, 'primary', datetime.date(2026,12,9))
        self.assertEqual([row['name'] for row in allowed], ['Vinquibus'])

    def test_frame_export(self):
        import lzma
        index = lzma.compress(b'ExportWarframes_en.json!ab_+Cd-E\r\n', format=lzma.FORMAT_ALONE)
        data = [{'name': f'Frame{i}', 'parentName': f'/Lotus/Powersuits/A/A{i}BaseSuit',
                 'productCategory': 'Suits'} for i in range(67)]
        data.append(dict(data[0], name='Frame0 Prime'))
        with patch.object(equipment, 'download', side_effect=[index, json.dumps({'ExportWarframes': data})]):
            self.assertEqual(len(equipment.download_frames()), 67)
        with patch.object(equipment, 'download', side_effect=[index, json.dumps({'ExportWarframes': data[:20]})]):
            with self.assertRaises(ValueError):
                equipment.download_frames()

    def test_equipment_noop(self):
        fixture = json.loads(equipment.TARGET.read_bytes())
        fixture['updated_at'] = '2020-01-01T00:00:00Z'
        with TemporaryDirectory() as directory:
            path = Path(directory) / 'catalog.json'
            original = json.dumps(fixture).encode()
            path.write_bytes(original)
            with patch.object(equipment, 'TARGET', path), patch.object(equipment, 'download_frames', return_value=fixture.get('invigorationFrames', {})), patch.object(equipment, 'download_category', return_value=[]), patch.object(equipment, 'group_families', side_effect=lambda items, key: fixture['categories'][key]):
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
