// Sheets of silk, one behind another; each has a bright edge and falls off into the dark of the next.
uniform vec3 pal[6];   // from the depth to the light
uniform float time, light;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float wob(float x, float s, float t){
    return .5*sin(x*1.3+s*4.1+t*.21) + .28*sin(x*2.7-s*2.3-t*.17) + .13*sin(x*5.1+s*7.7+t*.13);
}
vec3 ramp(float v){
    v=clamp(v,0.,1.)*5.; int i=int(min(floor(v),4.)); return mix(pal[i],pal[i+1],smoothstep(0.,1.,v-float(i)));
}
// p: 0..1.78 across, 0..1 down
vec3 silk(vec2 p){
    vec3 c = mix(ramp(.02), ramp(.16), smoothstep(1.,-.2,p.y+.25*sin(p.x*1.2+.6)));
    c += pal[3]*.16*exp(-3.2*length(p-vec2(1.35,.12)));
    const int N=8;
    for(int i=0;i<N;i++){
        float f=float(i)/float(N-1), s=float(i)*1.37+.4;
        float tilt=mix(-.34,.30,h1(s+2.)), amp=mix(.15,.21,h1(s));
        float e=mix(.20,1.02,f)+tilt*(p.x-.89)+amp*wob(p.x*mix(1.05,1.5,h1(s+5.)),s,time);
        float slope=dFdx(e)/max(dFdx(p.x),1e-6);
        float d=(p.y-e)/sqrt(1.+slope*slope);          // below the edge: on the sheet
        // the shade this sheet throws on what is behind it
        c=mix(c,pal[0]*.45+c*pal[1]*.9,mix(.72,.42,light)*exp(-max(-d,0.)/.05)*step(d,0.));
        float along=.5+.5*sin(p.x*1.9+s*3.3+time*.11);  // where along its edge the light falls
        float body=exp(-max(d,0.)/mix(.10,.26,along));
        float fold=.5+.5*sin(d*mix(16.,30.,h1(s+9.))+wob(p.x*2.2,s+3.,time)*3.4);
        float v=mix(.06,.98,body*mix(.38,1.,along))*mix(.78,1.,fold)+.05*f;
        vec3 sheet=ramp(v);
        sheet+=pal[5]*.55*exp(-max(d,0.)/.0045)*along*along; // the lit hem
        float a=smoothstep(-.0011,.0011,d);
        c=mix(c,sheet,a);
    }
    return c;
}
