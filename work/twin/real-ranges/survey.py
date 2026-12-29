"""Bake five metric terrain grids from the local Copernicus GLO-30 tiles.

Height is orthometric metres. Local +z points out from each main building.
Keep source route geometry separate from the artwork and expose the stations
used for reconstruction so that the result can be checked offline.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree

folder = Path(__file__).parent
# site, engine key, WGS84 centre (longitude, latitude), local zero, tile SW,
# approach rotation east of south (radians), radius of mesh in metres.
sites = [
    ('tai','taishan',117+5/60+54.1/3600,36+15/60+19.7/3600,1416,117,36,None,6150),
    ('hua','huashan',110.076776,34.481635,2082,110,34,np.pi/2,6900),
    ('zhu','hengshan-south',112.688944875,27.297484425,1294,112,27,.831824,9000),
    ('heng','hengshan-north',113.707991,39.659695,1247,113,39,np.pi/2,9200),
    ('song','songshan',112.931415,34.504792,597.2,112,34,0,11500),
]
sheng = (117+5/60+58.1/3600,36+15/60+16.71/3600)

def smooth(x):
    t = np.clip(x,0,1)
    return t*t*(3-2*t)

def length(points):
    return np.r_[0,np.cumsum(np.linalg.norm(np.diff(points,axis=0),axis=1))]

def grid(extent, extra):
    knots = [0,40,125,320,870,2400,4800,extent]
    side = np.concatenate([np.arange(a,b,s) for a,b,s in zip(knots,knots[1:],[1.25,3.5,7,15,32,70,130])] + [[extent]])
    return np.unique(np.r_[-side[1:][::-1],side,extra])

def write(path, data):
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))

def bake(site, key, lon, lat, datum, west, south, bearing, extent):
    rows = np.asarray(Image.open(folder/(site+'.tif')))
    if site=='song':
        rows = np.hstack([rows,np.asarray(Image.open(folder/'junji.tif'))])
    # Tangent plane at the site origin. Project lon and lat separately using
    # WGS84's prime-vertical and meridian radii, not Web Mercator metres.
    phi = np.deg2rad(lat)
    e2 = .006694379990141
    f = 1-e2*np.sin(phi)**2
    east = np.deg2rad(6378137*np.cos(phi)/np.sqrt(f))
    north = np.deg2rad(6378137*(1-e2)/f**1.5)
    if bearing is None:
        bearing = np.arctan2((sheng[0]-lon)*east,(lat-sheng[1])*north)
    c,s = np.cos(bearing),np.sin(bearing)

    def local(x,y):
        e = (x-lon)*east
        d = (lat-y)*north
        return np.array([e*c-d*s, e*s+d*c])
    def geo(x,z):
        return [lon+(x*c+z*s)/east,lat+(x*s-z*c)/north]
    def sample(x,z):
        lng,latitudes = geo(x,z)
        coords = [np.atleast_1d((south+1-latitudes)*3600),np.atleast_1d((lng-west)*3600)]
        values = map_coordinates(rows,coords,order=1,cval=-999)
        assert values.min()>0, (site,'outside grid')
        return values.astype(float)-datum

    raw = json.loads((folder/(site+'-osm.json')).read_text())['elements']
    ways = {item['id']:item for item in raw if item['type']=='way'}
    nodes = {item['id']:(item['lon'],item['lat']) for item in raw if item['type']=='node'}
    def path(wid):
        pts = [nodes[p] for p in ways[wid]['nodes']]
        features.append(dict(type='Feature',properties=dict(site=key,way=wid),
                             geometry=dict(type='LineString',coordinates=pts)))
        return np.array([local(*p) for p in pts])

    # End stations are shared at every junction. Resample *on the curve*
    # rather than linearly in control-point index, including at switchbacks.
    route = []
    sections = []
    def leg(title, pts, a, b, n, half, last_half=None):
        pts = np.asarray(pts)
        arc = length(pts)
        curve = CubicSpline(arc,pts,bc_type='natural')
        sampled = curve(np.linspace(0,arc[-1],max(100,4*n)))
        track = length(sampled)
        t = np.linspace(0,1,n+1)
        x,z = [np.interp(t*track[-1],track,col) for col in sampled.T]
        levels = a+(b-a)*t
        widths = half + ((last_half or half)-half)*t
        stations = np.stack([x,z,levels,widths],axis=1)
        if route:
            assert np.linalg.norm(route[-1][:3]-stations[0,:3])<.01
            route.pop()
        sections.append(dict(name=title,index=len(route),n=n,run=round(track[-1],2),
                             fromY=round(a+datum,2),toY=round(b+datum,2)))
        route.extend(stations)
    knots_x,knots_z = [],[]
    controls = []
    def pin(name,lng,latitude,elevation,radius):
        x,z = local(lng,latitude)
        controls.append((name,x,z,elevation,radius))
    court = None
    if site=='tai':
        top = local(*sheng)
        dragon = local(117.1005043,36.2526215)
        a,b,d = path(169049691),path(1449707867),path(1456078095)
        leg('十八盘起点至龙门',np.vstack([a[:15],dragon]),-258,-183,393,1.75)
        leg('龙门至升仙坊',np.vstack([dragon,a[15:24],b[1:],d[1:7],top]),-183,-75,767,1.75)
        leg('升仙坊至南天门',np.vstack([top,d[10:15],[0,13],[0,5]]),-75,0,473,1.75)
        knots_x = np.arange(-179,18,2)
        knots_z = np.arange(42,603,3)
        court = [6,5]
        pin('玉皇顶',117.103265,36.257004,1532.7,180)
    elif site=='hua':
        a,b,d,e,f,g = [path(w) for w in [216613972,216613977,1375858405,1375858407,216613980,1375858408]]
        leg('苍龙岭上行',a,-422,-317,530,.58)
        leg('五云峰',b[:6],-317,-244,351,.68,1.05)
        leg('金锁关',b[5:],-244,-132,727,1.05)
        leg('西峰岔口',np.vstack([d,e[1:]]),-132,-67,406,1.05)
        # Round the U-bend at the W peak junction so that the width of
        # two adjacent flights never overlaps at the shared waypoint.
        turn = f[-1]
        approach = np.vstack([f[:-1],turn+[-5,5.1],turn+[-1.3,2.85],turn])
        leg('西峰北坡',approach,-67,-91,347,1.05)
        # The final ~25 m lead onto the reconstructed palace courtyard.
        leg('翠云宫',np.vstack([g[0],turn+[-1.4,-2.75],turn+[-4.6,-4.1],g[1:10],[2,35],[0,19],[0,10]]),-91,0,486,1.05,1.35)
        knots_x = np.arange(24,716,4)
        knots_z = np.r_[np.arange(28,504,5),np.arange(504,562,1),np.arange(61,91,1.1)]
        knots_x = np.r_[knots_x,np.arange(46,100,1.18)]
        court = [8,10]
        for item in [('落雁峰',110.078108,34.477791,2154.9,330),
                     ('朝阳峰',110.082047,34.481052,2090,202),
                     ('玉女峰',110.080756,34.480574,2042.5,142),
                     ('云台峰',110.081309,34.493432,1614.9,228)]:
            pin(*item)
    elif site=='zhu':
        a = path(446128084)
        leg('祝融峰上山道',np.vstack([a[:7],[1,23],[0,17.5]]),-37,0,497,1.66,2.24)
        court = [9,17.5]
        pin('祝融峰',112.689703,27.297219,1300.2,100)
        knots_z = np.arange(44,280,2)
    elif site=='heng':
        # The footbridge and hillside ascent are interpretive links between
        # the opposite bank and the existing gallery, not measured stair counts.
        leg('金龙峡望寺台',[[10,72],[4,65],[-17,48],[-38,35],[-49,24],[-52,15]],-37,-26,146,1.6,1.2)
        leg('依崖登阁',[[-52,15],[-55,11],[-68,8],[-73,5],[-70,3.5],[-53,4],[-38,5],[-24,5],[-16,4.85]],-26,0,151,1.2,1)
        knots_x = np.arange(-84,-24,1)
        knots_z = [-10,-8,-6,-5,-4,-3,-2,-1,-.5,.5,1]
        pin('天峰岭',113.72596,39.67166,2016.1,226)
    else:
        # Keep the gentle fall through the forest instead of flattening it.
        leg('塔林南径',[[0,67],[0,0],[0,-55]],0,0,174,1.76)
        knots_x = np.arange(-80,81,2)
        knots_z = np.arange(-68,72,2)
        pin('峻极峰',113.04073,34.51104,1491.7,168)
    summit, sx, sz, altitude, _ = controls[0]
    collar = np.array([-110,-69,-43,-28,-18,-11,-6,-3,0,3,6,11,18,28,43,69,110])
    knots_x = np.r_[knots_x,sx+collar,[p[1] for p in controls[1:]]]
    knots_z = np.r_[knots_z,sz+collar,[p[2] for p in controls[1:]]]
    if site=='tai':
        knots_x = np.r_[knots_x,sx+np.arange(-28,29,2)]
        knots_z = np.r_[knots_z,sz+np.arange(-28,29,2)]
    xs,zs = grid(extent,knots_x),grid(extent,knots_z)
    x,z = np.meshgrid(xs,zs)
    y = sample(x,z)
    baseline = y.copy()
    if site=='song':
        y = y - .12*np.exp(-((x/100)**2+(z/88)**2))-.15*(1-smooth((np.abs(x)-1.9)/1.6))*(1-smooth((np.abs(z)-66)/3))
        for row in route:
            row[2] = sample(row[0],row[1]).item()+.06
    if site=='hua':
        # Short, steep ridges are heavily undersampled. Limit summit residuals
        # to the high massif. Restore the five summits with compact kernels.
        y += 128*np.exp(-((x+5)/637)**2-((z-257)/632)**2)
    def nearest(a,b):
        return (np.abs(zs-b).argmin(),np.abs(xs-a).argmin())
    for name,px,pz,alt,r in controls:
        i = nearest(px,pz)
        y += (alt-datum-y[i])*np.exp(-1.9*((x-px)**2+(z-pz)**2)/r**2)
    if site=='heng':
        span = 1-smooth((np.abs(x+12)-69)/100)
        bed = -40+.85*np.sin(x*.059+z*.026)+smooth((-z+20)/70)*4
        rim = 65+8*np.cos(x*.09)-4*np.sin(.21*x)
        mask = span*(1-smooth((z-82)/81))*(1-smooth((-z-12)/86))
        surface = bed + (rim-bed)*smooth((-z-7.3)/3.1)
        y += (surface-y)*mask

    pts = np.array(route)
    distances,indices = cKDTree(pts[:,:2]).query(np.stack([x,z],axis=-1))
    level = pts[indices,2]
    if site=='hua':
        # Lift the ridge around the trace, not the whole adjacent valley.
        thin = 1-smooth((indices-520)/195)
        radius = 58*thin+94*(1-thin)
        weight = np.exp(-((np.maximum(distances-1,0)/radius)**1.4))
        crest = level-.44-np.maximum(0,distances-.65)*(.72+1.85*thin)
        y += weight*(crest-y)
    if site=='tai':
        residual = pts[:,2]-sample(pts[:,0],pts[:,1])
        y += residual[indices]*np.exp(-(distances/44)**2)
    if site=='zhu':
        y += (level-y)*.72*np.exp(-(distances/46)**2)
    if court:
        edge = np.maximum(np.abs(x)-court[0],np.abs(z)-court[1])
        target = -.31 - np.maximum(0,edge)*.34
        y += (target-y)*(1-smooth((edge-1)/26))
    # Interpolate small-scale crags only near each reconstructed route.
    # No long-wave displacement of the measured surrounding ranges.
    if site!='song':
        mask = smooth((distances-2)/9)*(1-smooth((distances-28)/86))
        if court:
            mask *= smooth((edge-1)/7)
        detail = (np.sin(.22*x+.105*z)*np.cos(.16*z-.011*x)+.32*np.cos(x*.55-z*.85)
                +.36*np.sin(x*.74+.82*z)*np.cos(.41*z)+.27*np.sin(1.26*x+.57*z))
        y += mask*detail*dict(hua=5.8,tai=2.95,heng=.46,zhu=.94)[site]
        # Cut a bench into the slope only where there is masonry. Make the
        # structural shoulder deep enough for the spacing between grid points.
        width = pts[indices,3]
        spread = 5 if site!='hua' else 6
        shoulder = np.maximum(distances-width,0)
        target = level-.53-(1.52 if site=='hua' else .29)*shoulder
        if site=='heng':
            # This portion crosses the void on a viaduct. The visible
            # retaining ribs run into the rear wall, not down to the valley.
            y += (target-y)*(1-smooth(shoulder/5))*smooth((indices-88)/29)*(1-smooth((indices-141)/43))
        else:
            y += (target-y)*(1-smooth((shoulder-.64)/spread))

    # Resolve any overlap of the trail bench with neighbouring summit
    # corrections. The centre samples carry the published spot heights.
    for name,px,pz,alt,r in reversed(controls):
        i = nearest(px,pz)
        radius = min(64, r*.6)
        radial = np.hypot(x-px,z-pz)
        y += (alt-datum-y[i])*(1-smooth(radial/radius))
        if name==summit:
            top = alt-datum
            cap = np.maximum(0,radial-3)
            crown = top-.34*cap+.082*cap*np.sin(x*.52)*np.cos(z*.41)
            y += (crown-y)*(1-smooth(cap/16))
            fall = dict(hua=.28,tai=.11,zhu=.05,heng=.21,song=.16)[site]
            limit = top - np.maximum(0,radial-3)*fall*(1-smooth((radial-74)/205))
            y = np.minimum(y,limit+np.maximum(radial-360,0)*.25)
            if site=='tai':
                # Jade Emperor Temple faces geographical south.
                u,v = x-sx,z-sz
                e,d = u*c+v*s,-u*s+v*c
                court_edge = np.maximum(abs(e)-15.6,abs(d+2)-13.25)
                y += (top-1.12-y)*(1-smooth((court_edge-3)/10))

    # Preserve the road cut through the southern ridgeline after adding
    # the nearby summit control. The two features are only 18 m apart.
    if site in ('zhu','hua'):
        edge = np.maximum(distances-pts[indices,3],0)
        cut = (1-smooth((edge-1.6)/6)) * smooth((radial-5)/6)
        y += np.minimum(0,level-.69-y)*cut
    # Quantise the final displayed samples to 5 cm. Collision interpolates
    # the same two triangles per cell at runtime, reading this exact buffer.
    assert np.isfinite(y).all() and np.min(y+datum)>0
    heights = np.rint((y+datum)*20).astype('<u2')
    heights.tofile(folder/(site+'.u16'))
    grid_data = dict(xs=xs.tolist(),zs=zs.tolist())
    data = dict(id=key,site=site,datum=datum,terrain=grid_data,route=np.round(pts,4).tolist(),
                sections=sections,court=court,bearing=bearing,summit=[summit,sx,sz,altitude],gridRadius=(10900 if site=="song" else min(6200,extent-1050)),ceiling=round(heights.max()/20)+650)
    write(folder/(site+'.json'),data)
    station = []
    for section in sections+[dict(index=len(pts)-1,name='终点')]:
        idx = section['index']
        u,v,h,w = pts[idx]
        lng,latitude = geo(u,v)
        station.append([section['name'],round(lng,7),round(latitude,7),round(h+datum,2),
                        round(sample(u,v).item()+datum,2)])
    meta = dict(id=key,center=[lon,lat],rotation=round(np.rad2deg(bearing),4),datum=datum,
                extent=extent,size=[len(xs),len(zs)],source=[west,south],levels=[int(heights.min())/20,int(heights.max())/20],
                sections=sections,stations=station,anchors=[[n,round(a,1),round(b,1),h,round(float(y[nearest(a,b)]+datum),2)] for n,a,b,h,r in controls],
                fraction=round(float(np.mean(np.abs(y-baseline)>.1)),4))
    print(site,len(xs),len(zs),meta['levels'],round(sum(r['run'] for r in sections),2),flush=True)
    return meta

if __name__=='__main__':
    features = []
    report = {site[0]:bake(*site) for site in sites}
    write(folder/'survey-meta.json',report)
    write(folder/'paths.geojson',dict(type='FeatureCollection',features=features,
        attribution='© OpenStreetMap contributors | https://www.openstreetmap.org/copyright | ODbL 1.0'))
