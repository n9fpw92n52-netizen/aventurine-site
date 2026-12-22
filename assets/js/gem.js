// The aventurine: a faceted stone traced per pixel in one small shader (no 3D library).
// Light refracts through 25 cut planes, bounces inside the stone and catches gold flecks.
const c = document.getElementById('gem'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
const P = [[0, 1, 0, .5]]; const ring = (n, y, d, o) => { for (let i = 0; i < n; i++) { const a = (i + o) / n * 6.28318, s = Math.sqrt(1 - y * y); P.push([Math.cos(a) * s, y, Math.sin(a) * s, d]); } };
ring(8, .62, .78, 0); ring(8, 0, .985, .5); ring(8, -.7, .71, .25);
const V = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const F = `precision highp float;uniform vec2 r;uniform vec4 q[25];uniform vec2 a;uniform float t,f;
mat3 rot(){float cy=cos(a.x),sy=sin(a.x),cx=cos(a.y),sx=sin(a.y);return mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx);}
float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 env(vec3 d){float s=smoothstep(.72,.98,dot(d,normalize(vec3(-.5,.75,.55)))),w=smoothstep(.86,.99,dot(d,normalize(vec3(.85,.25,.45)))),b=smoothstep(.8,1.,dot(d,normalize(vec3(.1,-.6,.8))));
 return vec3(.03,.10,.075)+vec3(.08,.24,.17)*(d.y*.5+.5)+vec3(1.,.98,.9)*s*1.5+vec3(.95,.76,.42)*w*(1.+f)+vec3(.35,.75,.56)*b*.5;}
void main(){vec2 u=(gl_FragCoord.xy*2.-r)/r.y*1.16;mat3 m=rot();vec3 o=vec3(u,4.)*m,d=vec3(0.,0.,-1.)*m;float A=-9.,B=9.;vec3 n=vec3(0.);
 for(int i=0;i<25;i++){float k=dot(q[i].xyz,d),e=q[i].w-dot(q[i].xyz,o);if(abs(k)<1e-5){if(e<0.)A=99.;}else{float x=e/k;if(k<0.){if(x>A){A=x;n=q[i].xyz;}}else B=min(B,x);}}
 float cover=smoothstep(0.,.035,B-A);if(A>=B){gl_FragColor=vec4(0.);return;}
 vec3 p=o+d*A,col=vec3(0.),R=m*reflect(d,n);float fr=.05+.95*pow(1.-max(dot(-d,n),0.),5.);vec3 through=vec3(1.),v=refract(d,n,1./1.55);
 for(int j=0;j<4;j++){float T=9.;vec3 N=vec3(0.);for(int i=0;i<25;i++){float k=dot(q[i].xyz,v);if(k>1e-4){float x=(q[i].w-dot(q[i].xyz,p))/k;if(x>1e-3&&x<T){T=x;N=q[i].xyz;}}}
  for(int s=0;s<5;s++){vec3 g=(p+v*T*(float(s)+.5)/5.)*8.5,id=floor(g);float z=h(id);if(z>.62){vec3 w=fract(g)-.5-.3*(vec3(h(id+3.),h(id+7.),h(id+11.))-.5);float tw=pow(max(0.,sin(z*90.+dot(a,vec2(9.,7.))+t*.5)),5.);col+=through*vec3(1.,.8,.42)*smoothstep(.17,.03,length(w))*(.35+3.6*tw)*(1.+f);}}
  through*=exp(-vec3(1.5,.38,.8)*T*.6);p+=v*T;vec3 e=refract(v,-N,1.55);if(dot(e,e)>.01){col+=through*env(m*e)*.8;through*=.35;}v=reflect(v,-N);}
 col=col*(1.-fr)+env(R)*fr*1.3+env(R)*.05;col+=vec3(.02,.07,.05);col=1.-exp(-col*2.1);
 gl_FragColor=vec4(pow(col,vec3(.88))*cover,cover);}`;
if (gl) {
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, V)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, F)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), uR = U('r'), uA = U('a'), uT = U('t'), uF = U('f'); gl.uniform4fv(U('q'), new Float32Array(P.flat()));
  let ax = .4, ay = .34, v = calm ? 0 : .0045, flash = 0, seen = true, drag = null, q = 1, prev = 0, slow = 0, n = 0;
  const size = () => { const w = Math.round(c.clientWidth * Math.min(devicePixelRatio, 2) * q); if (w && c.width !== w) { c.width = c.height = w; gl.viewport(0, 0, w, w); } };
  const draw = now => { gl.uniform2f(uR, c.width, c.height); gl.uniform2f(uA, ax, ay); gl.uniform1f(uT, calm ? 0 : now / 1000); gl.uniform1f(uF, flash * 1.6); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const loop = now => {
    run = 0; const dt = Math.min(50, now - prev || 16); prev = now;
    // On a slow phone the stone quietly drops its resolution instead of its frame rate.
    if (n++ > 10 && q > .5) { slow = slow * .9 + (dt > 30 ? .1 : 0); if (slow > .6) { q -= .2; slow = 0; n = 0; } }
    if (!drag) { ax += v * dt / 16; if (Math.abs(v) > .0045) v *= .965; else if (!calm && v) v = Math.sign(v) * .0045; ay += (.34 - ay) * .02; } if (flash > 0) flash = Math.max(0, flash - dt / 700);
    size(); draw(now); if (seen && !document.hidden && (!calm || drag || flash)) go();
  };
  let run = 0; const go = () => { if (!run) run = requestAnimationFrame(loop); };
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) go(); }).observe(c); document.addEventListener('visibilitychange', go); new ResizeObserver(go).observe(c);
  c.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; c.setPointerCapture(e.pointerId); go(); });
  c.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; ax += dx * .012; ay = Math.max(-.5, Math.min(1.1, ay + dy * .008)); v = dx * .001; go(); });
  ['pointerup', 'pointercancel'].forEach(k => c.addEventListener(k, () => { drag = null; if (calm) v = 0; else if (Math.abs(v) < .0045) v = .0045; }));
  addEventListener('avflash', () => { flash = 1; go(); }); go();
} else c.hidden = true;
// The stone floats exactly above the mannequin's neck, whichever gown is on stage.
const g = document.querySelector('.stage:not(.photo) .gown');
if (g) g.decode().then(() => {
  const w = 60, hh = Math.round(w * g.naturalHeight / g.naturalWidth), k = document.createElement('canvas'); k.width = w; k.height = hh; const x = k.getContext('2d'); x.drawImage(g, 0, 0, w, hh); const px = x.getImageData(0, 0, w, Math.max(3, Math.round(hh * .04))).data; let s = 0, m = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 128) { s += ((i - 3) / 4) % w + .5; m++; } if (m) { const st = c.parentElement.clientWidth, off = (s / m / w - .5) * g.clientWidth / st * 100; g.style.left = 50 - off + '%'; }
}).catch(() => {});
