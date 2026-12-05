const data=[
  ['mike','大眼仔','Mike Wazowski','#abce58','#e3ebdc','怪兽电力公司'],
  ['lotso','草莓熊','Lotso','#d36b86','#f4e2e5','玩具总动员'],
  ['sulley','毛怪','Sulley','#61babb','#e0eeee','怪兽电力公司'],
  ['woody','胡迪','Woody','#c48e4b','#f1e8d6','玩具总动员'],
  ['buzz','巴斯光年','Buzz Lightyear','#96ba5c','#e9ecdf','玩具总动员'],
  ['rex','抱抱龙','Rex','#80b56e','#dfebde','玩具总动员'],
  ['walle','瓦力','WALL·E','#d4a349','#eee8d9','机器人总动员'],
  ['eve','伊芙','EVE','#80b6c4','#e3eaed','机器人总动员'],
  ['sadness','忧忧','Sadness','#70aacc','#dde7f2','头脑特工队'],
];
export const catalog=data.map(([id,name,en,accent,wash,film])=>({id,name,en,accent,wash,film}));
export const slots=['左前下','右前下','左前上','右前上','左后下','右后下','左后上','右后上'];
export const faces={R:'右',U:'上',F:'前',L:'左',D:'下',B:'后'};
export const order=[2,3,0,1,7,6,5,4];
export const official='https://www.popmart.com/us/products/6274/disney-pixar-pop-cube-cubiec-series-figures';
