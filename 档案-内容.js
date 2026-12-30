// 每个栏目按数组顺序显示。新增时复制一项，放到该栏的开头即可。
// 图片和下载路径均相对本目录。images 可放多图；files 可同时列出多系统安装包。
const library = {
  spaces: [
    {
      title:'木序', group:'居住', meta:'概念习作　 /　木格与起居室',
      images:['图像/空间-木序.webp'],
      text:'把一排木格放在西侧，下午的光穿过格栅，落在沙发靠背和画框上。矮桌和球灯分别定下坐姿和站姿的视线高度。',
      related:'木序'
    },
    {
      title:'日隙', group:'展陈', meta:'概念习作　 /　小型画廊',
      images:['图像/空间-日隙.webp'],
      text:'一张长凳面对两件展品。侧窗的光从凳下穿过，把地面与展墙连成一幅画。',related:'日隙'
    },
    {
      title:'赤阶', group:'公共空间', meta:'概念习作　 /　天井与台阶',
      images:['图像/空间-赤阶.webp'],
      text:'一道红墙将天井分为两半。右侧是连续升高的踏步，左侧只留一颗石球，观察两种尺度的投影。',related:'赤阶'
    },
    {
      title:'光庭', group:'公共空间', meta:'交互习作　 /　拱窗与日照',
      images:['图像/相位-光庭.webp'],
      text:'在拱窗旁移动光线，观察长凳与墙面的明暗关系。',demo:'交互/光庭-日照.html'
    }
  ],
  references: [
    {
      title:'巴塞罗那展馆', group:'展陈', meta:'Mies van der Rohe / Lilly Reich',
      images:['图像/案例-展馆.svg'],text:'屋顶、低台与独立墙体怎样把人引向水面？从平面里找出不依靠门框的空间分界。',
      source:'https://miesbcn.com/the-pavilion/',sourceName:'Fundació Mies van der Rohe'
    },
    {
      title:'光之教堂', group:'文化', meta:'Tadao Ando',
      images:['图像/案例-教堂.svg'],text:'观察光从十字形切口进入后，粗糙的地面、木椅与混凝土墙如何分别接住它。',
      source:'https://www.archdaily.com/101260/ad-classics-church-of-the-light-tadao-ando',sourceName:'ArchDaily'
    },
    {
      title:'流水别墅', group:'居住', meta:'Frank Lloyd Wright',
      images:['图像/案例-别墅.svg'],text:'从壁炉旁走向挑台，低矮的天花与开敞的树冠形成一次尺度变化。',
      source:'https://fallingwater.org/',sourceName:'Fallingwater'
    },
    {
      title:'萨伏伊别墅', group:'居住', meta:'Le Corbusier / Pierre Jeanneret',
      images:['图像/案例-萨伏伊.svg'],text:'沿坡道从架空层走到屋顶花园，对比转向时横窗和洞口里的景色。',
      source:'https://www.villa-savoye.fr/en',sourceName:'Centre des monuments nationaux'
    }
  ],
  models: ['木序','日隙','赤阶'].map((name,i)=>({
    title:name, group:['居住','展陈','公共空间'][i], meta:'OBJ + MTL　 /　空间模型',
    images:['图像/模型-'+name+'.svg','图像/空间-'+name+'.webp'],
    text:'概念练习模型，包含场景几何和基础材质色。单位为米，Z 轴向上。解压后保持两个文件同目录，导入 room.obj。效果图的相机和光照不在包内。',
    files:[{label:'ZIP',url:'下载/'+name+'-空间模型.zip'}]
  })),
  apps: [
    {
      title:'Yugan',group:'iOS 客户端',meta:'粒子流光节点客户端　 /　v4.0 · 零成本直下 · 新人送 1 GB',
      images:['图像/软件-Yugan.svg'],text:'纯黑 OLED 5 层精密星尘粒子环 × 底部丝绒流光轮播 × 原生共享元素变形。已深度融入本页顶部旗舰展台，支持 GitHub Releases 零成本直链下载、TrollStore / SideStore / AltStore 一键导入及新人注册免费领 1 GB 体验流量。',
      demo:'下载/yugan/设计预览-Yugan粒子流光版-v4.0.html',
      source:'#yg-delivery-desk',sourceName:'直达下载台 ↓'
    },
    {
      title:'光谱',group:'图形',meta:'曲线生成器　 /　v1.0',
      images:['图像/软件-光谱.svg'],text:'调整频率与色相，暂停在喜欢的瞬间，导出 PNG。下载解压后用浏览器打开，无需安装。',
      demo:'下载/光谱-曲线生成器.html',files:[{label:'离线 ZIP',url:'下载/光谱-曲线生成器.zip'}]
    },
    {
      title:'尺度',group:'设计辅助',meta:'比例换算　 /　v1.0',
      images:['图像/软件-尺度.svg'],text:'输入尺寸与制图比例，在图纸和实物间双向换算。支持毫米、厘米和米。下载解压后用浏览器打开。',
      demo:'下载/尺度-比例换算.html',files:[{label:'离线 ZIP',url:'下载/尺度-比例换算.zip'}]
    }
  ]
};
