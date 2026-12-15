(() => {
  const stage = document.getElementById('saturn-stage');
  const canvas = document.getElementById('saturn-canvas');
  const copy = document.querySelector('.hero-copy');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const links = [...document.querySelectorAll('[data-auth-link]')];
  const framed = window.parent !== window;
  let shot = 0, progress = 0, start = 0, arrived = false, visualPaused = false;
  let frame = () => {};
  const duration = 3650;

  function enter(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
    event.preventDefault();
    if (shot) return;
    shot = 1;
    start = performance.now();
    document.body.dataset.inFlight = 'yes';
    document.body.dataset.shot = 'orbit';
    copy.inert = true;
    if (!reduce.matches && window.scrollY) window.scrollTo({top:0, behavior:'smooth'});
    stage.focus({preventScroll:true});
  }
  links.forEach(link => link.addEventListener('click', enter));

  if (framed) window.addEventListener('message', event => {
    if (event.source === window.parent && event.origin === location.origin &&
        event.data?.type === 'stellafolk:visual-pause') visualPaused = true;
  });

  function animate(now) {
    if (!visualPaused) requestAnimationFrame(animate);
    if (shot) progress = reduce.matches ? 1 : Math.min(1, Math.max(0,(now-start)/duration));
    frame(now);
    if (shot && progress === 1 && !arrived) {
      arrived = true;
      document.body.dataset.inFlight = 'no';
      if (framed) window.parent.postMessage({type:'stellafolk:auth'}, location.origin);
      else location.assign(links[0]?.href || './auth.html');
    }
  }
  requestAnimationFrame(animate);

  const ramp = (t, a, b) => {
    const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
  const mix = (a, b, t) => a + (b - a) * t;

  async function init() {
    const T = await import('../../planet-gallery/vendor/three.module.min.js');
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.autoClear = false;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(37, 1, .015, 160);
    const uniforms = { uTime: { value: 0 }, uEye: { value: camera.position } };
    const vertex = `
      varying vec3 P;
      void main() {
        P = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.);
      }`;
    const common = `
      const vec3 L = normalize(vec3(-.842, .47, .317)); // sunlight, in Saturn's equatorial frame
      const float polar = .935;
      float sq(float x) { return x * x; }
      float hash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                   mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
      }
      float band(float r, float a, float b, float w) {
        return smoothstep(a-w,a+w,r) * (1.-smoothstep(b-w,b+w,r));
      }
      // The same optical profile casts the shadows and draws the visible ring gaps.
      float ringDepth(float r, float w) {
        float d = .17 * band(r,1.26,1.535,w+.016)
                + .89 * band(r,1.535,1.945,w+.006)
                + .063 * band(r,1.95,2.025,w+.002)
                + .63 * band(r,2.024,2.359,w+.004)
                + .12 * band(r,2.381,2.399,w+.002);
        return d * (1. - .94 * band(r,2.267,2.285,w+.001)
                       - .45 * band(r,1.709,1.72,w+.001));
      }`;
    const fragment = `
      varying vec3 P;
      uniform float uTime;
      uniform vec3 uEye;
      ${common}`;

    // Oblate spheroid. Shade the limb on the surface itself, with no outer shell.
    const sphere = new T.Mesh(new T.SphereGeometry(1, 192, 128), new T.ShaderMaterial({
      uniforms, vertexShader: vertex, fragmentShader: fragment + `
      void main() {
        vec3 q = normalize(P);
        vec3 pos = q * vec3(1.,polar,1.);
        vec3 n = normalize(q * vec3(1.,1./polar,1.));
        vec3 V = normalize(uEye-pos);
        float lat = q.y;
        // Wrap around longitude without a seam, with differential flow by latitude.
        float a = uTime*.028 + .18*sin(lat*9.);
        vec2 belt = mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz;
        float curl = noise(belt*3.1+vec2(lat*11.,lat*19.))-.5;
        vec2 stream = vec2(belt.x + .35*belt.y, lat + curl*.019);
        float billows = noise(belt*vec2(56.,18.) + vec2(curl*4.,lat*175.));
        stream.y += (billows-.5)*.006;
        float wisps = .48*noise(stream*vec2(8.,72.)+curl)
                    + .30*noise(stream*vec2(23.,151.)+3.*curl)
                    + .16*noise(stream*vec2(57.,325.)+7.*curl)
                    + .06*noise(stream*vec2(129.,543.))-.5;
        float y = lat + curl*.011 + wisps*.016;
        float decks = .57 + .14*cos(18.*y-.1) + .096*sin(y*42.+.5)
                    + .071*sin(y*79.+.8*curl) + .042*sin(y*136.+wisps)
                    + .022*cos(y*251.+3.*wisps) + .28*wisps + .044*(billows-.5);
        decks -= .14*band(y,.31,.355,.026) + .09*band(y,-.48,-.38,.03);
        decks += .12*exp(-sq(y*7.));
        vec3 clouds = mix(vec3(.47,.265,.165), vec3(1.05,.937,.747), clamp(decks,0.,1.));
        clouds = mix(clouds, vec3(.43,.50,.57)+decks*.24, smoothstep(.58,.97,abs(y))*.75);
        // Trace the sunlight through the equatorial plane; gap and penumbra widths
        // increase with distance without erasing the illuminated Cassini division.
        float t = -pos.y/L.y;
        float radius = length(pos.xz + t*L.xz);
        float shadow = step(.0,t)*ringDepth(radius, .006+.008*abs(t));
        float mu = dot(n,L);
        float day = pow(max(0.,mu+.035),.63)*smoothstep(-.035,.06,mu);
        float light = day * (1.-.86*shadow);
        float facing = clamp(dot(n,V),0.,1.);
        vec3 fill = vec3(.039,.060,.114) * (.42+.58*facing);
        vec3 c = clouds*(fill + vec3(1.12,1.06,.98)*light);
        c += vec3(.009,.014,.029) + vec3(.065,.088,.137)*exp(-sq(lat*4.))*max(-mu,0.);
        c *= .82+.18*smoothstep(.01,.48,facing);
        float edge = pow(1.-facing,19.)*smoothstep(.04,.60,mu)*(1.-shadow);
        c += vec3(.39,.31,.196)*edge;
        gl_FragColor = vec4(c,1.);
      }`
    }));
    sphere.scale.y = .935;
    scene.add(sphere);

    const geometry = new T.RingGeometry(1.235, 2.435, 512, 1);
    geometry.rotateX(-Math.PI/2);
    const rings = new T.Mesh(geometry, new T.ShaderMaterial({
      uniforms, vertexShader: vertex, side: T.DoubleSide, transparent: true, depthWrite: false,
      fragmentShader: fragment + `
      // Analytic filtering keeps fine radial grooves stable at grazing angles.
      float track(float r, float f, float phase, float footprint) {
        return sin(r*f+phase) * (1.-smoothstep(.9,4.2,footprint*f));
      }
      void main() {
        float r = length(P.xz);
        float width = fwidth(r);
        float density = ringDepth(r, min(.019, .46*width));
        if (density < .002) discard;
        vec3 V = normalize(uEye-P);
        float a = atan(P.z,P.x);
        float phase = a - uTime*.145/pow(r,1.5);
        float coarse = noise(vec2(r*53.,3.3))-.5;
        float fine = (noise(vec2(r*302.,11.))-.5)*(1.-smoothstep(.001,.008,width));
        float detail = .28*coarse + .24*fine + .074*track(r,141.,.4,width)
                     + .046*track(r,363.,1.3,width) + .032*track(r,927.,.7,width);
        // Uneven arcs of ice and translucent radial spokes revolve at orbital speed.
        float ice = .5+.5*cos(phase*13.+.7*sin(phase*5.)+2.*r);
        float spoke = pow(ice,17.)*band(r,1.58,1.937,.04);
        vec2 orbit = vec2(cos(phase),sin(phase))*r;
        float knots = noise(orbit*12.)-.5;
        float arcs = noise(vec2(orbit.x*13.+orbit.y*7.,r*84.))-.5;
        float striae = detail + .26*arcs + .14*knots - .21*spoke;
        // Resolve individual braids of ice only when the projected scale allows it.
        float approach = 1.-smoothstep(.35,2.5,length(P-uEye));
        vec2 ridges = vec2(orbit.x*148. + orbit.y*43.,r*690.);
        float grains = noise(orbit*528.)-.5;
        striae += approach*(.22*(noise(ridges)-.5)+.16*grains
                          + .07*track(r,1740.,knots,width));
        float opacity = clamp((.94+striae)*density,0.,.996);
        opacity = 1.-pow(1.-opacity,clamp(.54/max(.03,V.y),1.,2.3));
        // Sun ray against the same oblate surface as the globe.
        vec3 S = normalize(L*vec3(1.,1./polar,1.));
        float along = -dot(P,S);
        float b = length(P + max(along,0.)*S);
        float eclipse = smoothstep(.97,1.035,b);
        float scatter = pow(max(0.,dot(V,-L)),6.);
        float glint = .84+.1*cos(a-.81)+.38*scatter;
        vec3 colour = mix(vec3(.55,.593,.688),vec3(1.,.88,.70),
                          clamp(.14+.77*density+.65*coarse,0.,1.));
        colour *= (.97+striae*.91)*glint;
        colour *= mix(vec3(.067,.085,.14),vec3(1.),eclipse);
        gl_FragColor = vec4(colour,opacity);
      }`
    }));
    rings.renderOrder = 1;
    scene.add(rings);

    // At low altitude the closest icy fragments rise just above their own lanes.
    // Their orbital speed matches the moving texture. The globe still occludes them.
    const ice = new T.BufferGeometry();
    const particles = new Float32Array(7200 * 3);
    let seed = 672;
    function random() {
      seed = Math.imul(16807,seed) >>> 0;
      return seed / 4294967296;
    }
    for (let i=0; i<particles.length; i+=3) {
      const r = random()<.48 ? 1.55+.39*random() : 2.03+.32*random();
      particles[i] = r;
      particles[i+1] = .0008 + .013 * random()**4;
      particles[i+2] = random()*Math.PI*2;
    }
    ice.setAttribute('position',new T.BufferAttribute(particles,3));
    const fragments = new T.Points(ice, new T.ShaderMaterial({
      uniforms, transparent:true, depthWrite:false,
      vertexShader: `
        uniform float uTime;
        varying float opacity;
        void main() {
          float r = position.x;
          float a = position.z + uTime*.145/pow(r,1.5);
          vec3 p = vec3(r*cos(a),position.y,r*sin(a));
          vec4 view = modelViewMatrix*vec4(p,1.);
          float h = position.y/.014;
          opacity = (.35+.5*h)*(1.-smoothstep(.35,1.43,length(view.xyz)));
          opacity *= smoothstep(.008,.013,abs(r-2.276));
          gl_PointSize = clamp((.59+1.35*h)/max(.29,-view.z),1.,4.8);
          gl_Position = projectionMatrix*view;
        }`,
      fragmentShader: `
        varying float opacity;
        void main() {
          float d = length(gl_PointCoord-.5);
          gl_FragColor = vec4(vec3(1.,.945,.854),opacity*(1.-smoothstep(.09,.50,d)));
        }`
    }));
    fragments.frustumCulled = false;
    fragments.renderOrder = 2;
    scene.add(fragments);
    // Sky rays follow the lens, not a screen-space texture pan. The planets below
    // have finite depths, so their motion also includes the camera's translation.
    const skyScene = new T.Scene(), skyCamera = new T.Camera();
    const skyU = {
      rays: { value: new T.Matrix4() },
      uTime: uniforms.uTime,
      uSize: { value: new T.Vector2() }
    };
    const sky = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
      uniforms: skyU, depthTest: false, depthWrite: false,
      vertexShader: `
        varying vec3 viewRay;
        uniform mat4 rays;
        void main(){
          viewRay = (rays * vec4(position.xy,1.,1.)).xyz;
          gl_Position = vec4(position.xy,0.,1.);
        }`,
      fragmentShader: `
        varying vec3 viewRay;
        uniform float uTime;
        uniform vec2 uSize;
        ${common}
        float plume(vec2 p) {
          float f = 0., amp = .54;
          for (int i=0; i<5; i++) {
            f += amp*noise(p);
            p = mat2(1.62,-1.28,1.28,1.62)*p + 2.6;
            amp *= .48;
          }
          return f;
        }
        vec3 stars(vec2 uv,float count,float seed) {
          vec2 q = uv*count;
          vec2 cell = floor(q);
          float id = hash(cell+seed);
          vec2 delta = fract(q)-.14-.72*vec2(hash(cell+seed*1.31),hash(cell+seed*2.83));
          float px = clamp(length(fwidth(q))*.69,.006,.32);
          float big = smoothstep(.974,1.,id);
          float size = .014+.025*big+.023*id;
          float d = length(delta);
          float core = (1.-smoothstep(max(0.,size-px*.67),size+px*.67,d))*min(1.,size*1.55/px);
          float glow = big*exp(-d*9.)*.43;
          vec3 tint = mix(vec3(.52,.69,1.),vec3(1.,.87,.7),hash(cell-2.7));
          return tint * smoothstep(.62,.99,id) * (core+glow) * (.95+.05*sin(uTime*.42+id*74.));
        }
        void main() {
          vec3 D = normalize(viewRay);
          vec2 p = vec2(atan(D.x,-D.z),asin(D.y));
          vec2 uv = gl_FragCoord.xy/uSize-.5;
          float mar = plume(p*3.7+vec2(4.2,3.4));
          float fold = plume(p*6.7+vec2(mar*1.6,-mar*1.8));
          float filaments = plume(p*vec2(10.,19.)+fold*2.);
          float lane = exp(-sq(4.9*(p.y+.26-p.x*.31+.42*(fold-.5))));
          float veil = lane * smoothstep(.21,.80,.65*fold+.35*filaments);
          vec3 ink = vec3(.009,.016,.043)+ vec3(.025,.045,.10)*mar;
          ink += mix(vec3(.11,.227,.384),vec3(.36,.14,.148),smoothstep(.35,.77,mar))*veil;
          ink += vec3(.064,.091,.134)*fold*exp(-sq((p.y+p.x*.8+.25)*5.));
          ink *= 1.-.6*lane*smoothstep(.49,.86,filaments);
          ink += stars(p,109.,13.)*.46+stars(p,37.,27.)*.94+stars(p,211.,31.)*.21;
          ink *= 1.-.62*dot(uv,uv);
          gl_FragColor = vec4(ink,1.);
        }`
    }));
    sky.frustumCulled = false;
    skyScene.add(sky);

    const satellites = [
      // opening screen coordinates, apparent radius, distance, palette
      [.474,.198,.036,10.8,[.34,.51,.73]],
      [.89,.157,.019,24,[.67,.427,.268]],
      [.393,.827,.011,39,[.48,.54,.61]]
    ].map(([x,y,size,depth,tint],i) => {
      const body = new T.Mesh(new T.SphereGeometry(1,48,32), new T.ShaderMaterial({
        uniforms:{ tint:{value:new T.Vector3(...tint)}, seed:{value:7.41*i} },
        vertexShader:vertex, fragmentShader:`
          varying vec3 P;
          uniform vec3 tint;
          uniform float seed;
          ${common}
          void main(){
            vec3 n = normalize(P);
            float terrain = .11*noise(n.xy*16.+seed)+.14*noise(n.zy*4.+seed);
            float streak = .07*sin(n.y*35.+terrain*24.);
            vec3 c = vec3(.011,.018,.042)+tint*(.57+terrain+streak)*pow(max(0.,dot(n,L)),.72);
            gl_FragColor = vec4(c,1.);
          }`
      }));
      scene.add(body);
      return { body,x,y,size,depth };
    });

    // The approach, low banking pass and final dolly have separate timing curves.
    // Set image scale independently of camera distance so the pull up from the
    // rings still feels like a push in. The optical axis always targets the origin.
    const center = new T.Vector3(), ray = new T.Vector3();
    function pose(t, layout) {
      const { aspect, mobile, x0, y0, cx, cy, startSize, endSize } = layout;
      const dive = ramp(t,0,.53);
      const rise = ramp(t,.49,.95);
      const pan = ramp(t,.37,.927);
      const push = ramp(t,.485,.945);
      const skim = dive - rise;
      const azimuth = -.10 + .22*dive + .35*ramp(t,.25,.91);
      const elevation = .331 - .266*dive + .344*rise;
      const bank = .33-.27*ramp(t,.02,.48)+.322*ramp(t,.425,.95);
      const distance = 6.0-3.77*dive+1.23*rise;
      fragments.visible = distance < 3.84;
      const diameter = mix(startSize,endSize, .27*dive+.73*push);
      const x = mix(x0,cx,pan) + (mobile ? .17 : .099)*skim;
      const y = mix(y0,cy,pan) - (mobile ? .16 : .124)*skim;
      const orbit = distance*Math.cos(elevation);
      camera.position.set(orbit*Math.sin(azimuth),distance*Math.sin(elevation),orbit*Math.cos(azimuth));
      camera.lookAt(0,0,0);
      camera.rotateZ(-bank);
      camera.aspect = aspect;
      camera.fov = T.MathUtils.radToDeg(2*Math.atan(1/(diameter*Math.sqrt(distance*distance-1))));
      camera.updateProjectionMatrix();
      // Off-axis framing leaves the copy clear at launch. At rest the projected
      // centre coincides with the viewport centre, even for an oversized hero.
      camera.projectionMatrix.elements[8] = 1-2*x;
      camera.projectionMatrix.elements[9] = 2*y-1;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.updateMatrixWorld();
    }

    function positionSatellites(layout) {
      pose(0,layout);
      const halfH = Math.tan(T.MathUtils.degToRad(camera.fov/2));
      satellites.forEach(({body,x,y,size,depth},i) => {
        if (layout.mobile) {
          x = [.195,.871,.815][i];
          y = [.625,.51,.865][i];
          size *= .60;
        }
        ray.set(2*x-1,1-2*y,0).unproject(camera).sub(camera.position).normalize();
        body.position.copy(camera.position).addScaledVector(ray,depth);
        body.scale.setScalar(depth*halfH*2*size);
      });
    }

    const started = performance.now();
    let layout;
    frame = now => {
      if (document.hidden || visualPaused) return;
      const box = stage.getBoundingClientRect();
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      const vw = document.documentElement.clientWidth, vh = window.innerHeight;
      if (!layout || layout.w !== w || layout.h !== h || layout.vh !== vh || layout.vw !== vw) {
        renderer.setPixelRatio(Math.min(devicePixelRatio, w<720 ? 1.45 : 1.6, Math.sqrt(2100000/(w*h))));
        renderer.setSize(w,h,false);
        renderer.getDrawingBufferSize(skyU.uSize.value);
        const mobile = w<=820 && w/h<1.2;
        const aspect = w/h;
        layout = {
          w,h,vw,vh,aspect,mobile,
          cx:.5,cy:.5,
          x0:mobile ? .533 : .747,
          y0:mobile ? .76 : .50,
          startSize:mobile ? Math.min(.32,.61*aspect) : Math.min(.578,.31*aspect),
          endSize:Math.min(.895*vh/h,.84*aspect)
        };
        positionSatellites(layout);
      }
      layout.cx = (vw/2-box.left)/w;
      layout.cy = (vh/2-box.top)/h;
      pose(progress,layout);
      uniforms.uTime.value = reduce.matches ? 0 : (now-started)*.001;
      skyU.rays.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
      renderer.clear();
      renderer.render(skyScene,skyCamera);
      renderer.render(scene,camera);
      center.set(0,0,0).project(camera);
      const xy = [(box.left+w*(.5+center.x*.5))/vw,(box.top+h*(.5-center.y*.5))/vh];
      const value = xy.map(v => v.toFixed(4)).join(',');
      if (stage.dataset.planetCenter !== value) stage.dataset.planetCenter = value;
      if (stage.dataset.ready !== 'yes') stage.dataset.ready = 'yes';
    };
    canvas.addEventListener('webglcontextlost',e => {
      e.preventDefault();
      stage.dataset.ready = 'no';
      frame = () => {};
    });
    canvas.addEventListener('webglcontextrestored',() => location.reload());
  }
  init().catch(e => {
    stage.dataset.ready = 'no';
    stage.dataset.failure = String(e);
    console.warn('Saturn preview: still image active',e);
  });
})();
