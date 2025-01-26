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
          // More realistic sky colors
          vec3 dayTop = vec3(0.3, 0.5, 0.85);     // Softer blue
          vec3 dayBottom = vec3(0.6, 0.8, 0.95);   // Lighter blue
          
          vec3 sunriseTop = vec3(0.2, 0.3, 0.5);   // Darker blue
          vec3 sunriseBottom = vec3(0.9, 0.7, 0.5); // Warm orange
          
          vec3 sunsetTop = vec3(0.15, 0.2, 0.4);    // Deep blue
          vec3 sunsetBottom = vec3(0.8, 0.3, 0.1);  // Deep orange-red
          
          vec3 nightTop = vec3(0.02, 0.02, 0.05);   // Very dark blue
          vec3 nightBottom = vec3(0.05, 0.05, 0.1);  // Slightly lighter dark blue
          
          vec3 topColor, bottomColor;
          
          // Normalize time to ensure smooth looping
          float normalizedTime = mod(t, 24.0);
          
          // Improved transitions with better overlap
          if(normalizedTime < 5.0) { // Deep night
            topColor = nightTop;
            bottomColor = nightBottom;
          } else if(normalizedTime < 7.0) { // Night to sunrise
            float f = smoothstep(5.0, 7.0, normalizedTime);
            topColor = mix(nightTop, sunriseTop, f);
            bottomColor = mix(nightBottom, sunriseBottom, f);
          } else if(normalizedTime < 9.0) { // Sunrise to day
            float f = smoothstep(7.0, 9.0, normalizedTime);
            topColor = mix(sunriseTop, dayTop, f);
            bottomColor = mix(sunriseBottom, dayBottom, f);
          } else if(normalizedTime < 16.0) { // Full day
            topColor = dayTop;
            bottomColor = dayBottom;
          } else if(normalizedTime < 18.0) { // Day to sunset
            float f = smoothstep(16.0, 18.0, normalizedTime);
            topColor = mix(dayTop, sunsetTop, f);
            bottomColor = mix(dayBottom, sunsetBottom, f);
          } else if(normalizedTime < 20.0) { // Sunset to night
            float f = smoothstep(18.0, 20.0, normalizedTime);
            topColor = mix(sunsetTop, nightTop, f);
            bottomColor = mix(sunsetBottom, nightBottom, f);
          } else { // Back to deep night
            float f = smoothstep(20.0, 24.0, normalizedTime);
            topColor = nightTop;
            bottomColor = nightBottom;
          }
          
          return mix(bottomColor, topColor, smoothstep(0.0, 1.0, vUv.y));
        }

        void main() {
          vec2 uv = vUv;
          vec3 skyColor = getSkyColor(time);
          
          // Improved cloud rendering
          float cloudNoise = fbm(uv * 5.0 + time * 0.05);
          float cloudMask = smoothstep(0.5 - cloudCoverage * 0.4, 0.7, cloudNoise);
          
          vec3 cloudColor = vec3(1.0);
          float normalizedTime = mod(time, 24.0);
          float dayNight = smoothstep(16.0, 20.0, normalizedTime) - smoothstep(4.0, 7.0, normalizedTime);
          cloudColor = mix(vec3(0.95), vec3(0.1), dayNight);
          
          // Reduced cloud intensity
          vec3 finalColor = mix(skyColor, cloudColor, cloudMask * 0.4);
          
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

      // Slower time progression (3x slower than before)
      this.currentTime += (deltaTime * 8) / 24; // Adjusted speed
      this.currentTime = this.currentTime % 24; // Ensure smooth looping

      this.updateTime(this.currentTime);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

new SkyShader();