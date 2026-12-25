# 《仙境游园》五岳实景路径依据

## 坐标和尺度

国家测绘局、建设部 2007 年第 1 号公告给出的五处峰顶高程为泰山玉皇顶 1532.7 m、华山南峰 2154.9 m、衡山祝融峰 1300.2 m、恒山天峰岭 2016.1 m、嵩山峻极峰 1491.7 m。华山旧资料中的 2160.5 m、祝融峰旧值 1289.8 m 与公告冲突，峰顶按公告。悬空寺和塔林各自在山腰、山麓，须单独取高。[公告全文](https://www.fjjsjl.org.cn/article/view/1004) · [国家测绘局消息及测量说明](https://wap.sciencenet.cn/mobile.php?cat=news&id=178537&mobile=1&type=detail)

本页经纬度按东经、北纬十进制度排列。对本目录五份 `*-osm.json` 采用 WGS84 椭球局部切平面，分别按卯酉圈、子午圈曲率半径换算东西、南北距离。沿原折线累加平距，地标取最近投影，首点记 0。曲线平滑、门前留台、裁短或添加支路均会改变成景里程。表内小数便于复算。步道线来自开放地图，数据精度受标注和采样限制。当地志书的度分秒只做同源相对距离及交叉核验，书中未注明坐标基准。[OSM 坐标说明](https://wiki.openstreetmap.org/wiki/FAQ)

五地地表值在对应 `.tif` 的 1 角秒点栅格上按经纬度双线性采样。该尺度在此约 24–28 m × 31 m，树冠、崖壁和谷底会混在相邻格中。台阶、廊桥和刃脊需单独建面，周边地貌再向栅格缓接。[Copernicus DEM 数据说明](https://registry.opendata.aws/copernicus-dem/)

开放地图数据 © OpenStreetMap contributors，ODbL 1.0。游戏菜单或制作名单可放可读署名和版权页入口。对外提供所用或改编的路线数据库时附来源、许可及适用的共享条款。下文只取公开文献中的事实和开放地图要素，未导入游客轨迹或图片。[版权和许可](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) · [游戏与模拟署名指南](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines#Computer_games_and_simulations)

## 东岳泰山 · 龙门至南天门

泰山区地方志按开山 → 龙门 → 升仙坊 → 南天门分成 393、767、473 级。自龙门上行合计 **1240 级**，全段 1633 级。景区将最后一段概称约 480 级、150 m，《泰山志》里程表同记 0.15 km。地图括号里沿途累计编号 5643、6429、6912 相减为 786、483，级数建模优先用地方志的分段统计。地方志称全段约 0.8 km，起点和量距方法与地图线有差异。[泰山区《泰山》十八盘](https://shandong-chorography.org/database/c91/section/6/article/37/) · [景区管委会红门游览线](https://tsgw.taian.gov.cn/art/2021/5/26/art_363479_10320188.html) · [《泰山志》道路里程表](https://shandong-chorography.org/database/b9/section/1/article/927/)

| 定位点 | 经度，纬度 | 沿线平距 m | 高程依据 |
| --- | --- | ---: | --- |
| [十八盘线起点](https://www.openstreetmap.org/node/1802227378) | 117.1017311，36.2509421 | 0 | 地表约 1158 m |
| [龙门牌坊](https://www.openstreetmap.org/node/13298430822) | 117.1005043，36.2526215 | 222.3 | 地表约 1234 m，缺现场高程 |
| [升仙坊](https://www.openstreetmap.org/node/3444365415) | 117.0994148，36.2546169 | 481.6 | 遗迹志 1341 m |
| [南天门门槛](https://www.openstreetmap.org/node/4712919266) | 117.0983730，36.2554439 | 614.9 | 遗迹志 1416 m |

由西北向上的两段石路通过 15.1 m 的共线台阶衔接。龙门投影在下段从 0 起计第 14、15 点之间，升仙坊在上段第 8、9 点之间。龙门至升仙坊平距约 259.3 m，末段 133.3 m，合计约 392.6 m。上下两条主线标宽 3.5 m，中间共线路段标宽 1 m，是局部待核值。[下段](https://www.openstreetmap.org/way/169049691) · [接续段](https://www.openstreetmap.org/way/1449707867) · [上段](https://www.openstreetmap.org/way/1456078095)

《泰安历史文化遗迹志》记升仙坊（117.0994722，36.2546417）、南天门（117.0983611，36.2554722），与上述地图点相差约 5.8、3.3 m。书内两点平距约 135.9 m，高差 75 m。按地图门槛平距 133.3 m 算，末段斜距约 153 m，473 级平均升 0.159 m、平进 0.282 m，包含平台余量。景区导览另称南天门 1460 m。为保持同源高度差，建议先取 1416 m。龙门取约 1230 m 时，前段每级约升 0.145 m，末段更密更陡。[升仙坊实录](https://shandong-chorography.org/database/b9/section/13/article/468/) · [南天门实录](https://shandong-chorography.org/database/b9/section/13/article/454/)

- 龙门西面有草书题刻，东临大龙峪。志书记载旧坊已毁，现图标有牌坊，尚缺现状尺寸。石壁谷东侧飞龙岩、西侧翔凤岭，末段西崖有侧似佛首的突岩。石阶随峡谷略折，紧十八盘朝山口直上，石护墙、铁扶手和休息台形成短暂停顿。志书 70–80° 描述的是岩层倾角。[《泰山志》十八盘](https://shandong-chorography.org/database/b9/section/1/article/142/)
- 升仙坊横跨中线，宽 2.82 m、通高 4.6 m，两根方柱、单门、石雕庑殿顶。南天门下层宽 9.65、深 6.26、高 4.7 m，条石券洞宽 3.7、高 3.25 m。上层摩空阁三间，宽 8.43、深 5.2、高 5.3 m，黄琉璃重檐歇山，明间拱门、两次间各开一窗。门楼轮廓可从升仙坊下方透过崖缝看到。[石坊形制](https://shandong-chorography.org/database/b9/section/13/article/468/) · [门楼形制](https://shandong-chorography.org/database/b9/section/13/article/454/)

## 西岳华山 · 苍龙岭至金锁关

北峰向南依次经擦耳崖、上天梯、阎王砭，过救苦台后上苍龙岭，再经五云峰到金锁关。苍黑色窄脊两侧急落，西望青柯坪深涧，东临飞鱼岭，窄处不足 1 m。岭上端有“韩退之投书处”。媒体记拓修后约 530 余级，1998 年增辟东侧复道。此数描述险脊，后续五云峰和金锁关段尚缺分段级数。关楼建在三峰口，石拱、古松、成串锁具与红绳集中在关前后。[陕西省风景园林协会](https://www.sxfjyl.org/h-nd-49.html) · [生态中国网](https://eco.gov.cn/news_info/40433.html) · [险道拓修记录](https://travel.sina.com.cn/china/2012-04-11/1618172118_3.shtml)

| 路线控制点 | 经度，纬度 | 平距 m | 模型高程建议 m |
| --- | --- | ---: | ---: |
| [西支上行起点](https://www.openstreetmap.org/node/989112653) | 110.0823618，34.4878739 | 0 | 约 1660 |
| [直脊末端](https://www.openstreetmap.org/node/989111849) | 110.0827140，34.4866750 | 137.7 | 按阶数渐升 |
| [复道汇合点](https://www.openstreetmap.org/node/989111501) | 110.0826649，34.4865234 | 168.4 | 约 1765 |
| [近五云峰的路点](https://www.openstreetmap.org/node/989112845) | 110.0820402，34.4860215 | 252.7 | 约 1840 |
| [金锁关前路点](https://www.openstreetmap.org/node/989112133) | 110.0812932，34.4829771 | 624.1 | 约 1950 |

西支主脊先向南略偏东，前 138 m 近直线，最后约 31 m 短折后再接上行石阶。入口北侧 34 m 另有苍龙岭地名点，五云峰地名点在近峰路点西约 21 m，金锁关地名点离终点不足 3 m。东侧另有反向复道。中央脊顶作窄石阶、细立柱配铁链，局部拓宽供停步，主脊横断面快速收窄，避免在崖侧铺成长空栈道。[西支](https://www.openstreetmap.org/way/216613972) · [东侧复道](https://www.openstreetmap.org/way/216613981) · [至金锁关](https://www.openstreetmap.org/way/216613977)

- 渭南市资料给北峰 1614.9 m。岭脊约 1700 m 见百科“苍龙行云”段，所引《华山志》202–205 页仅核到书目。按 530 级各升约 0.198 m 反推险脊升约 105 m，平均高程约 1713 m。1660 和 1765 是据此设置的两个拟合端点。[渭南市华山简介](https://weinan.qinfeng.gov.cn/info/1095/36343.htm) · [苍龙行云转引](https://wapbaike.baidu.com/item/%E5%8D%8E%E5%B1%B1/198) · [《华山志》书目](https://ci.nii.ac.jp/ncid/BA89469326)
- 五云峰 1838 m、金锁关 1950 m 来自游记。金锁关旅游资料另有 1900、1950 m 两种说法，建议以约 1950 m 试配，未取得官方测点。地图把五云峰标成 1614.9 m，与北峰相同且低于苍龙岭，可信度低。[游记中的两处高度](https://www.sohu.com/a/228029039_629885) · [约 1950 m](https://www.tang.org.cn/76635.html) · [1900 m](https://www.tang.org.cn/65772.html) · [五云峰地图点](https://www.openstreetmap.org/node/11428033384)
- 在北峰、苍龙岭、五云峰、金锁关四个地名点，Copernicus 依次约 1456、1460、1499、1705 m，另查 Mapzen Skadi 约 1507、1499、1546、1759 m。两套格网均明显压低狭峰，苍龙岭单向西支首尾在 Copernicus 上仅升约 8.5 m。建议沿步道局部抬升山脊，保留深谷轮廓。上述比较只检验趋势，两个栅格产品的来源可能有重合。[Skadi 高程块](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N34/N34E110.hgt.gz) · [来源说明](https://github.com/tilezen/joerd/blob/master/docs/data-sources.md) · [格式说明](https://github.com/tilezen/joerd/blob/master/docs/formats.md)

## 南岳衡山 · 祝融峰

南天门上经狮子岩、高台寺、上封寺、天阶抵达祝融殿。山形宽缓，顶脊向外逐级下降，云雾和林带在峰侧交错。峰顶按国家公告的 1300.2 m 控制，省档案局旧介绍记 1289.8 m。[羊城派游线](https://k.sina.cn/article_5787187353_158f1789902000opf0.html) · [湖南省林业局](https://lyj.hunan.gov.cn/lyj/ztzl/gdzt/zrbhq/201512/t20151227_2587456.html) · [湖南省档案局](https://sdaj.hunan.gov.cn/sdaj/ggfw/hnts/lyzy/202105/t20210510_16528298.html)

上封寺轮廓中心约 112.6937162，27.2951429。末段从 112.6913527，27.2965903 向西、略转西北，约 265 m 至殿南 112.6889294，27.2972955，栅格地表约从 1257 升至 1287 m。祝融殿轮廓中心约 112.6889449，27.2974844，和独立的峰名点相距约 81 m。登殿动线应对准殿前沿。殿为两进花岗石建筑，屋面铁瓦约 70 × 30 cm。天阶精确级数、入口处高差仍待实测。[上封寺](https://www.openstreetmap.org/way/942801805) · [末段步道](https://www.openstreetmap.org/way/446128084) · [祝融殿](https://www.openstreetmap.org/way/942662861) · [殿宇材料](https://www.eco.gov.cn/news_info/40244.html)

## 北岳恒山 · 悬空寺

寺在金龙峡西岸翠屏峰崖壁，向东临峡。地图点 113.7079908，39.6596954。山门朝南贴崖，石径藏入岩缝，沿天然内凹龛壁从南向北串起院落、南楼、长线桥、北楼。外侧步道和寺内廊道须区分，半崖石阶与上层木栈接成回环。地图近寺折线约 260 m，只供外部进路定位。地名点周围 3 × 3 格约 1254–1367 m，直接贴地会产生大幅高低跳变。[恒山景区古建档案](https://www.byhs.net.cn/culture_detial/77.html) · [寺址](https://www.openstreetmap.org/node/1946786157) · [外围步道](https://www.openstreetmap.org/way/587459638)

景区概称整体约 32 m。院落 10 × 3 m，南楼约 8 × 4 m，北楼约 7 × 4 m，两楼三层，三面有廊，上层檐口错落，最高处为北楼三教殿。中间木栈约长 10 m、宽不足 1 m，岩缝中横挑梁，下面有纤细长木柱。各局部尺寸沿不同构件测量，拼接时需考虑搭接。景区称最高处距地 80 多米，县政府报道寺群距谷底高差约 60 m，基点未统一，宜用谷底到楼群约 60 m 作视觉参照。[恒山景区尺寸与修缮](https://www.byhs.net.cn/culture_detial/77.html) · [浑源县政府报道](https://www.hunyuan.gov.cn/hyxrmzfz/dtyw/202612/dff265bd36004dda9090b9e37a67de1b.shtml)

## 中岳嵩山 · 少林寺塔林

常住院西行约 280–300 m 到塔林边缘，少溪河在南侧由西向东流，坡地西北高东南低。联合国教科文组织 1305-005 的组团点 112.9355139，34.5072389 接近常住院山门。塔林围合面按地图多边形面积加权的中心约 112.9313224，34.5048686，距山门中心约 472 m，粗算面积 1.82 ha。地方报道的 1.4、1.99 ha 及 241 座含不同边界，应以围墙内统计控制实例密度。[世界遗产组团坐标](https://whc.unesco.org/en/list/1305/maps/) · [登封市古塔统计](https://www.dengfeng.gov.cn/gtwh/5265344.jhtml) · [登封市塔式说明](https://www.dengfeng.gov.cn/gtwh/5265270.jhtml) · [地图围合面](https://www.openstreetmap.org/way/181147410)

河南省政府采购公开的《少林寺塔林维修保护工程（一期）勘察设计方案》含总平面示意和 2018 年部分古塔激光扫描记录。围墙内 228 座，四边形 166、六边形 51、八边形 4、圆形 7。西区三层方砖塔实测地上高 2.895、3.250、3.835 m，五层宏公塔 6.485 m。中部裕公塔六边七级、十余米。分簇散置，西区以矮方塔为主，塔前有额，部分后置塔铭，少量有碑。让南门接游步道，利用北缘约 417 m 绕行线和内部约 241 m 折线构成前后层次，游路随坡起伏。[勘察报告与总图第 18–19 页](https://xinmi.zfcg.henan.gov.cn/cmsweb81e27e/nas/webfile2024/dengfeng/rootfiles/2025/11/19/714ddb94260e4e4fa2f9518917195f07.pdf#page=18) · [外围步道](https://www.openstreetmap.org/way/181147392) · [内部支线](https://www.openstreetmap.org/way/242713458)
