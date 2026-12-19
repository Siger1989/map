#pragma once
#include <algorithm>

namespace shantu::vk {
inline bool screenSegmentIntersectsRect(double left, double top, double right, double bottom,
                                        double x0, double y0, double x1, double y1) {
    if (left > right) std::swap(left, right);
    if (top > bottom) std::swap(top, bottom);
    double t0=0.0, t1=1.0, dx=x1-x0, dy=y1-y0;
    const double p[4]={-dx,dx,-dy,dy}, q[4]={x0-left,right-x0,y0-top,bottom-y0};
    for(int i=0;i<4;++i) {
        if (p[i] == 0.0) { if(q[i]<0.0) return false; continue; }
        double r=q[i]/p[i];
        if(p[i]<0.0) t0=std::max(t0,r); else t1=std::min(t1,r);
        if(t0>t1) return false;
    }
    return true;
}
}
