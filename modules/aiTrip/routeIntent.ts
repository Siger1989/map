import type { TripMode } from './client.ts';

// A follow-up such as “改成骑行” can reuse the current stops even if the reply omits them.
export function explicitTripMode(prompt: string): TripMode | undefined {
  if (/只(?:要|用|需)?(?:标点|标记|显示站点)|不(?:用|要|需要)(?:画线|连线|规划路线)/.test(prompt)) return 'pins';
  if (/只(?:画|要|用)?(?:示意线|直线)|(?:用|画|改成)示意线/.test(prompt)) return 'line';
  if (/画区域|圈出(?:区域|范围)|改成区域/.test(prompt)) return 'area';
  const modes=new Set<TripMode>();
  let rejectedTravel=false;
  for (const clause of prompt.split(/[，。！？；,!?;\n]/)) {
    for (const match of clause.matchAll(/骑行|骑(?:自行车|单车|车)|自行车|步行|徒步|走路|自驾|驾车|开车|(?:坐|乘(?:坐)?)地铁|(?:坐|乘(?:坐)?)公交|(?:坐|乘(?:坐)?)火车|(?:坐|乘(?:坐)?)高铁/g)) {
      const before=clause.slice(0, match.index);
      const after=clause.slice(match.index + match[0].length);
      if (/^(?:道|馆|店|街|主题|博物馆|俱乐部|服务站|广场|公园)/.test(after)) continue;
      if (/(?:不(?:想|要|用|打算|需要|会|再)?|别)(?:再|骑|坐|乘)?\s*$/.test(before)) {
        rejectedTravel=true;
        continue;
      }
      modes.add(/骑|自行车/.test(match[0])?'bicycle':/步行|徒步|走路/.test(match[0])?'pedestrian':/自驾|驾车|开车/.test(match[0])?'auto':'pins');
    }
  }
  if (modes.size===1) return [...modes][0];
  if (!modes.size && rejectedTravel) return 'pins';
}
