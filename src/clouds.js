// Closed cloud deck pierced by a cold opening. Sample the same density at
// successively lower altitudes to expose lit rims and shadowed undersides.
export const squall=`
float density(vec2 uv){
 vec4 shape=noise4(uv);
 vec2 drift=(shape.gb-.5)*.074;
 vec4 churn=noise4(uv*2.49+drift);
 vec4 fray=noise4(uv*7.3+churn.rg*.081);
 return .57*shape.r+.28*churn.r+.15*fray.g-.095*churn.b;
}
vec3 stormSky(vec3 d){
 float h=max(.001,d.y);
 vec3 opening=normalize(vec3( .151,.158,-1.));
 vec2 gap=(d.xy-opening.xy)*vec2(1.,2.32);
 float aperture=length(gap)*.84+max(.0,d.z);
 float near=exp(-aperture*5.);
 vec2 flow=vec2(weatherTime*.0016,weatherTime*.00045);
 vec2 uv=d.xz*(.102/(h+.148))+flow+vec2(.328,.661);
 float n=density(uv);
 float coverage=n+.315-.392*near+.06*smoothstep(.14,.46,h);
 float cover=smoothstep(.375,.557,coverage);
 vec2 shift=normalize(opening.xz/(opening.y+.148)-d.xz/(h+.148)+.00001);
 float shade=density(uv+shift*.011);
 float rim=sat(.4+(n-shade)*4.);
 float edge=exp(-abs(coverage-.494)*18.);
 float skyglow=exp(-5.3*aperture);
 vec3 cold=vec3(.46,.692,1.);
 vec3 gapLight=vec3(.05,.087,.151)+cold*skyglow*.91;
 vec3 bank=vec3(.007,.012,.023)*(.48+1.06*(1.-n));
 bank+=cold*(.11*rim+.039)*skyglow;
 bank+=cold*edge*(.151+rim*.49)*(.043+.61*skyglow);
 vec3 sky=mix(gapLight,bank,cover);
 // Rain shafts below the break, with the wind carrying them sideways.
 float slit=(d.x-.153+.86*(.163-h))/(.243-h*.59);
 float stripes=noise4(vec2(slit*.54+flow.x,.39)).r;
 float beam=exp(-sq(slit*1.27))*smoothstep(.02,.097,h)*(1.-smoothstep(.126,.165,h));
 sky+=cold*beam*(.027+.39*pow(stripes,2.1))*(1.-.36*cover);
 float mist=exp(-h*23.);
 float curtain=noise4(vec2(d.x*.51+d.z*.31+h*.45+flow.x,h*.55)).g;
 sky=mix(sky,vec3(.057,.096,.166)*(.62+.73*curtain+.58*near),mist);
 float dist=distance(d,bolt);
 float cloudFlash=exp(-dist*11.)*(.094+edge*.28+.23*(1.-n));
 vec2 channel=vec2(length(d.xz-bolt.xz),.39*(d.y-bolt.y));
 float halo=exp(-length(channel)*20.);
 sky+=vec3(.66,.815,1.)*flash*(.006+cloudFlash+.29*halo);
 return sky;
}
`
