"""Extract a separate searchable ODbL text file from a Geofabrik province PBF.
Usage: python -m pip install osmium
python scripts/build-osm-poi.py yunnan-latest.osm.pbf public/poi-osm/yunnan.tsv
"""
import sys
from pathlib import Path
import osmium

source, target = map(Path, sys.argv[1:])
reader = osmium.io.Reader(str(source))
print("Source timestamp", reader.header().get("osmosis_replication_timestamp"))
reader.close()
rows = []
categories = ("shop", "amenity", "tourism", "leisure", "office", "craft")
def clean(value):
    return ' '.join(value.split())

class Export(osmium.SimpleHandler):
    def process(self, obj, is_way):
        tags = obj.tags
        if not tags or not any(key in tags and tags[key] not in ("no", "vacant", "closed", "disused") for key in categories):
            return
        name = next((clean(tags[key]) for key in ("name:zh-Hans", "name:zh", "name", "name:en", "brand") if key in tags), "")
        if not name or len(name) > 160:
            return
        if is_way:
            if not obj.is_closed() or len(obj.nodes) < 4 or any(not n.location.valid() for n in obj.nodes):
                return
            pts = [(n.lon, n.lat) for n in obj.nodes]
            # Use a point on a central scanline of the polygon, inside its widest segment.
            lat = (min(y for x,y in pts) + max(y for x,y in pts)) / 2
            xs = sorted(a+(c-a)*(lat-b)/(d-b) for (a,b),(c,d) in zip(pts,pts[1:]) if (b>lat)!=(d>lat))
            if not xs or len(xs)%2:
                return
            l,r = max(zip(xs[::2],xs[1::2]), key=lambda span:span[1]-span[0])
            lon = (l+r)/2
        else:
            lon,lat = obj.location.lon, obj.location.lat
        address = tags.get("addr:full") or ''.join(tags.get("addr:"+k,"") for k in ("city","district","street","housenumber"))
        identity = ("w" if is_way else "n")+str(obj.id)
        rows.append(f"{name}\t{lon:.7f}\t{lat:.7f}\t{clean(address)}\t{identity}\n")
    def node(self, n):
        self.process(n, False)
    def way(self, w):
        self.process(w, True)

Export().apply_file(str(source), locations=True, idx="flex_mem")
target.parent.mkdir(parents=True,exist_ok=True)
target.write_text(''.join(sorted(rows)),encoding='utf8',newline='\n')
print('Records',len(rows),'Nodes',sum('\tn' in row for row in rows))
