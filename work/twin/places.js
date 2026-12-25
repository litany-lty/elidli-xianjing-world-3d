export const places={
  taihu:{name:'太湖',view:'长春桥 · 雪樱照影',primary:'songshan',passage:'穿过桥影'},
  wuyue:{name:'五岳',view:'中岳嵩山 · 少林塔林',primary:'taihu',passage:'穿过云隙'},
  ...Object.fromEntries(Object.entries({
    taishan:'泰山',huashan:'华山','hengshan-south':'衡山','hengshan-north':'恒山',songshan:'嵩山'
  }).map(([id,name])=>[id,{name:'五岳',file:'五岳·'+name,primary:'taihu',passage:'回到湖畔'}]))
}
