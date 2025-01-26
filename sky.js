import * as THREE from 'https://cdn.skypack.dev/three@0.132.2';

class SkyShader {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.renderer = new THREE.WebGLRenderer({
      canvas: document.getElementById('skyCanvas'),
      antialias: true
    });
    
    this.isAutomatic = true; 
    this.lastTime = performance.now();
    this.currentTime = 12.0;
    
    this.init();
    this.createSky();
    this.setupControls();
    this.animate();
  }

  init() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.camera.position.z = 1;
    
    window.addEventListener('resize', () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    });
  }

  createSky() {
    const skyGeometry = new THREE.PlaneGeometry(2, 2);
    const skyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 12.0 },
        cloudCoverage: { value: 0.5 },
        resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform float cloudCoverage;
        uniform vec2 resolution;
        varying vec2 vUv;

        // Noise functions
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float fbm(vec2 p) {
          float value = 0.0;
          float amplitude = 0.5;
          float frequency = 1.0;
          for(int i = 0; i < 6; i++) {
            value += amplitude * noise(p * frequency);
            amplitude *= 0.5;
            frequency *= 2.0;
          }
          return value;
        }

        vec3 getSkyColor(float t) {
          // Day colors
          vec3 dayTop = vec3(0.4, 0.6, 1.0);
          vec3 dayBottom = vec3(0.8, 0.9, 1.0);
          
          // Sunset colors
          vec3 sunsetTop = vec3(0.2, 0.3, 0.5);
          vec3 sunsetBottom = vec3(0.8, 0.4, 0.2);
          
          // Night colors
          vec3 nightTop = vec3(0.05, 0.05, 0.1);
          vec3 nightBottom = vec3(0.1, 0.1, 0.2);
          
          vec3 topColor, bottomColor;
          
          if(t < 6.0) { // Night to sunrise
            float f = t / 6.0;
            topColor = mix(nightTop, dayTop, f);
            bottomColor = mix(nightBottom, dayBottom, f);
          } else if(t < 18.0) { // Day
            float f = (t - 6.0) / 12.0;
            if(f < 0.5) {
              topColor = dayTop;
              bottomColor = dayBottom;
            } else {
              float sunset = (f - 0.5) * 2.0;
              topColor = mix(dayTop, sunsetTop, sunset);
              bottomColor = mix(dayBottom, sunsetBottom, sunset);
            }
          } else { // Sunset to night
            float f = (t - 18.0) / 6.0;
            topColor = mix(sunsetTop, nightTop, f);
            bottomColor = mix(sunsetBottom, nightBottom, f);
          }
          
          return mix(bottomColor, topColor, vUv.y);
        }

        void main() {
          vec2 uv = vUv;
          vec3 skyColor = getSkyColor(time);
          
          // Cloud generation
          float cloudNoise = fbm(uv * 5.0 + time * 0.1);
          cloudNoise = smoothstep(0.5 - cloudCoverage * 0.5, 1.0, cloudNoise);
          
          vec3 cloudColor = vec3(1.0);
          if(time < 6.0 || time > 18.0) {
            cloudColor = vec3(0.2); // Dark clouds at night
          }
          
          vec3 finalColor = mix(skyColor, cloudColor, cloudNoise * 0.5);
          
          gl_FragColor = vec4(finalColor, 1.0);
        }
      `
    });

    const skyMesh = new THREE.Mesh(skyGeometry, skyMaterial);
    this.scene.add(skyMesh);
    this.skyMaterial = skyMaterial;
  }

  setupControls() {
    const timeSlider = document.getElementById('timeSlider');
    const timeValue = document.getElementById('timeValue');
    const cloudSlider = document.getElementById('cloudSlider');
    const autoToggle = document.getElementById('autoToggle');

    timeSlider.addEventListener('input', (e) => {
      this.isAutomatic = false;
      autoToggle.checked = false;
      this.currentTime = parseFloat(e.target.value);
      this.updateTime(this.currentTime);
    });

    cloudSlider.addEventListener('input', (e) => {
      this.skyMaterial.uniforms.cloudCoverage.value = parseFloat(e.target.value);
    });

    autoToggle.addEventListener('change', (e) => {
      this.isAutomatic = e.target.checked;
      if (this.isAutomatic) {
        this.lastTime = performance.now();
      }
    });
  }

  updateTime(time) {
    this.skyMaterial.uniforms.time.value = time;
    const hours = Math.floor(time);
    const minutes = Math.floor((time - hours) * 60);
    const timeValue = document.getElementById('timeValue');
    const timeSlider = document.getElementById('timeSlider');
    timeValue.textContent = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    timeSlider.value = time;
  }

  animate() {
    requestAnimationFrame(this.animate.bind(this));

    if (this.isAutomatic) {
      const currentTime = performance.now();
      const deltaTime = (currentTime - this.lastTime) / 1000; 
      this.lastTime = currentTime;

      this.currentTime += (deltaTime * 24) / 8; 
      if (this.currentTime >= 24) {
        this.currentTime -= 24;
      }

      this.updateTime(this.currentTime);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

new SkyShader();