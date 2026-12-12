"""Offline smoke tests for scheduled jobs. Never write into the checkout."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import build_loadout_catalog as equipment
import build_drop_database as drops
import watch_patches as watch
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

    def test_completion_tables(self):
        html = """<tr><th>Profit-Taker - Phase 3</th></tr><tr><th>First Completion</th></tr>
          <tr><th>Final Stage</th></tr><tr><td>Gravimag</td><td>Common (100%)</td></tr>
          <tr><th>Subsequent Completions</th></tr><tr><td>Systems</td><td>Common (25%)</td></tr>
          <tr><th>Docks</th></tr><tr><td>Chips</td><td>Common (100%)</td></tr>
          <tr><th>Docks</th></tr><tr><td>Chips</td><td>Common (100%)</td></tr>"""
        table = drops.BeautifulSoup('<table>'+html+'</table>', 'html.parser').table
        boundaries = []
        rows = drops.parse_table('Bounties', 'Bounty Rewards', table, boundaries=boundaries)
        self.assertEqual([row[1] for row in rows[:2]], ['Profit-Taker - Phase 3'] * 2)
        self.assertIn('First Completion', rows[0][2])
        self.assertIn('Subsequent Completions', rows[1][2])
        self.assertEqual(boundaries[-2:], [[2, 'Docks'], [3, 'Docks']])
        self.assertEqual([row[4] for row in rows], [100, 25, 100, 100])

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

    def test_patch_watch(self):
        html = b"""<a href="/patch-notes/pc/45-0-8">Update</a>
            <a href="/patch-notes/pc/45-0-9">A</a>
            <a href="https://www.warframe.com/en/patch-notes/pc/45-0-10">B</a>
            <a href="/patch-notes/pc/45-0-10">Again</a>
            <a href="https://example.com/en/patch-notes/pc/98-0-0">Ignore</a>"""
        body = b'<div class="record"><div class="content">' + b'Patch note ' * 6 + b'</div></div>'
        self.assertEqual(watch.versions(html.decode()), ['45-0-10', '45-0-9', '45-0-8'])
        with patch.object(watch, 'download', side_effect=[html, body, body, body]):
            state, report = watch.scan({'45-0-8': 'older'})
            self.assertEqual(len(state), 3)
            self.assertIn('Edited', report[-1])
            self.assertIn('New', report[0])
        with patch.object(watch, 'download', side_effect=[html, body, body]):
            self.assertTrue(all('Unchanged' in line for line in watch.scan(state)[1]))
        with self.assertRaises(ValueError):
            watch.digest('<html>Request denied</html>')
        with self.assertRaises(ValueError):
            watch.versions('<html>No index</html>')

    def test_riven_additions_only(self):
        today = equipment.dt.date(2026, 12, 10)
        item = dict(name='Fixture Prime', uniqueName='/Lotus/Weapons/Test/Fixture',
                    productCategory='LongGuns', masterable=True, disposition=1, type='Shotgun',
                    releaseDate='2026-12-09', omegaAttenuation=1.2, codexSecret=False)
        with TemporaryDirectory() as directory:
            path = Path(directory) / 'table.js'
            original = 'const WP=[\n  ["Fixture",1,1.2]\n];\n'
            path.write_text(original)
            with patch.object(equipment, 'RIVEN_FILE', path):
                for bad in (dict(item, releaseDate='2099-01-01'), dict(item, masterable=False),
                            dict(item, type='Amp'), dict(item, disposition=None),
                            dict(item, name='Other'), dict(item, omegaAttenuation=0.8)):
                    equipment.append_rivens([bad], [item], today)
                equipment.append_rivens([item], [dict(item, codexSecret=True)], today)
                with self.assertRaises(ValueError):
                    equipment.append_rivens([dict(item, type='Rifle')], [item], today)
                self.assertEqual(path.read_text(), original)
                for _ in range(2):
                    equipment.append_rivens([item], [item], today)
                self.assertEqual(path.read_text().count('["Fixture Prime",1,1.2]'), 1)
                self.assertIn('["Fixture",1,1.2]', path.read_text())
                for kind, expected in [('Bow', '0,1.2,1'), ('Rifle', '0,1.2')]:
                    weapon = dict(item, name='New '+kind, type=kind)
                    equipment.append_rivens([weapon], [weapon], today)
                    self.assertIn('["New '+kind+'",'+expected+']', path.read_text())

    def test_equipment_lag(self):
        frames = {'Brysko': 'id', 'Unconfirmed': 'other'}
        rows = []
        parts = {f'Brysko {part} Blueprint' for part in ('Chassis', 'Systems', 'Neuroptics')}
        for _ in range(2):
            equipment.complete_frames(rows, frames, parts)
        self.assertEqual([r['name'] for r in rows], ['Brysko'])

    def test_frame_export(self):
        import lzma
        index = lzma.compress(b'ExportWarframes_en.json!ab_+Cd-E\r\n', format=lzma.FORMAT_ALONE)
        data = [{'name': f'Frame{i}', 'parentName': f'/Lotus/Powersuits/A/A{i}BaseSuit',
                 'productCategory': 'Suits', 'codexSecret': False} for i in range(67)]
        data.append(dict(data[0], name='Frame0 Prime'))
        with patch.object(equipment, 'download', side_effect=[index, json.dumps({'ExportWarframes': data})]):
            self.assertEqual(len(equipment.download_frames(equipment.export_index())), 67)
        with patch.object(equipment, 'download', side_effect=[index, json.dumps({'ExportWarframes': data[:20]})]):
            with self.assertRaises(ValueError):
                equipment.download_frames(equipment.export_index())

    def test_export_fallback(self):
        from urllib.error import HTTPError
        denied = HTTPError('https://origin.warframe.com', 403, 'Forbidden', {}, None)
        payload = json.dumps({'ExportWeapons': [{'name': 'Fixture'}]})
        for index in (None, ['ExportWeapons_en.json!fixture']):
            with patch.object(equipment, 'download', side_effect=[denied, payload]) as download:
                if index is None:
                    self.assertIsNone(equipment.export_index())
                self.assertEqual(equipment.public_export('ExportWeapons', index), [{'name': 'Fixture'}])
                self.assertEqual(download.call_args.args[0], equipment.EXPORT_MIRROR + 'ExportWeapons_en.json')
        with patch.object(equipment, 'download', return_value='{"ExportWeapons":{}}'):
            with self.assertRaises(ValueError):
                equipment.public_export('ExportWeapons', None)

    def test_equipment_noop(self):
        fixture = json.loads(equipment.TARGET.read_bytes())
        fixture['updated_at'] = '2020-01-01T00:00:00Z'
        with TemporaryDirectory() as directory:
            path = Path(directory) / 'catalog.json'
            original = json.dumps(fixture).encode()
            path.write_bytes(original)
            with patch.object(equipment, 'TARGET', path), patch.object(equipment, 'export_index', return_value=None), patch.object(equipment, 'download_frames', side_effect=OSError('offline')), patch.object(equipment, 'public_export', side_effect=OSError('offline')), patch.object(equipment, 'download_category', return_value=[{}]), patch.object(equipment, 'group_families', side_effect=lambda items, key: fixture['categories'][key]):
                equipment.main()
                self.assertEqual(original, path.read_bytes())
                fixture['categories']['primary'][0]['name'] += ' changed'
                equipment.main()
                self.assertNotEqual(original, path.read_bytes())
                self.assertEqual(json.loads(path.read_bytes())['invigorationFrames'], fixture['invigorationFrames'])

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
                data['source_date'] = '01 December, 2020'
                with self.assertRaises(ValueError):
                    drops.main()
                self.assertEqual(original, path.read_bytes())
                data['source_date'] = '2099-01-01'
                with self.assertRaises(ValueError):
                    drops.main()
                self.assertEqual(original, path.read_bytes())
                path.write_text(json.dumps(data))
                data['source_date'] = drops.dt.datetime.now(drops.dt.timezone.utc).date().isoformat()
                drops.main()
                self.assertEqual(json.loads(path.read_bytes())['source_date'], data['source_date'])


if __name__ == '__main__':
    unittest.main()
