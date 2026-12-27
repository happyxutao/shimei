// WebGL-only enhancement. Bundle with three@0.180.0 (see THREE-LICENSE):
// esbuild xiaoshi.js --bundle --format=esm --target=es2020 --minify --outfile=xiaoshi.bundle.js
import {
  AnimationMixer, DirectionalLight, HemisphereLight, LoopOnce, OrthographicCamera,
  Scene, TextureLoader, WebGLRenderer
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export async function createTraveler(canvas) {
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
  if(!context)throw Error('WebGL 2 unavailable')

  // The GLB embeds its PNG. Use the browser's image path (img-src blob:), not
  // ImageBitmapLoader's fetch(blob:), which would need a wider connect-src.
  const loader=new GLTFLoader()
  loader.register(parser=>{
    parser.textureLoader=new TextureLoader(parser.options.manager)
    return {name:'ShimeiEmbeddedImage'}
  })
  const {scene:model,animations}=await loader.loadAsync('assets/xiaoshi.glb?v=92')
  const clips=new Map(animations.map(clip=>[clip.name,clip]))
  const materials=new Set()
  model.traverse(node=>{if(node.isMesh)materials.add(node.material)})
  if(context.isContextLost()||![...materials].some(m=>m.map?.image)||
      !clips.has('Look around')||!clips.has('Write journal'))throw Error('Incomplete traveler')

  // Match the still's two-to-one portrait crop without recentering on each pose.
  const scene=new Scene(),halfHeight=5.86/2
  const camera=new OrthographicCamera(-halfHeight/2,halfHeight/2,halfHeight,-halfHeight,.1,25)
  camera.position.set(0,2.6+10*Math.tan(Math.PI/60),10)
  camera.lookAt(0,2.6,0)
  model.rotation.y=-14*Math.PI/180
  const sky=new HemisphereLight(0xfffdf7,0xc1d4df,1.95)
  const sun=new DirectionalLight(0xffedcf,2.15)
  const rim=new DirectionalLight(0xb9e6ff,1.65)
  sun.position.set(-4,5,5)
  rim.position.set(3,3,-4)
  scene.add(model,sky,sun,rim)

  const renderer=new WebGLRenderer({canvas,context,alpha:true})
  renderer.setClearColor(0,0)
  renderer.debug.onShaderError=()=>{throw Error('Traveler shader unavailable')}
  const mixer=new AnimationMixer(model)
  let action
  function play(name){
    mixer.stopAllAction()
    action=mixer.clipAction(clips.get(name)).reset().setLoop(LoopOnce,1).play()
    canvas.dataset.clip=name
  }
  // The cover supplies the only clock. Return false once the rest pose is drawn.
  function draw(delta,resize){
    if(context.isContextLost())throw Error('WebGL context lost')
    if(resize){
      const dpr=Math.min(2,Math.max(1.5,devicePixelRatio||1))
      const width=Math.max(1,Math.round(canvas.clientHeight*dpr/2))
      renderer.setSize(width,width*2,false)
    }
    if(action){
      const time=action.time+delta,remaining=action.getClip().duration-time
      if(remaining<=0){
        action.stop()
        action=null
        delete canvas.dataset.clip
      }else{
        // Blend each distinct head/pen pose into and back out of the bind pose.
        action.setEffectiveWeight(Math.min(1,time/.35,remaining/.4))
        mixer.update(delta)
      }
    }
    renderer.render(scene,camera)
    return !!action
  }
  function dispose(){
    mixer.stopAllAction()
    mixer.uncacheRoot(model)
    model.traverse(node=>node.geometry?.dispose())
    for(const material of materials){material.map?.dispose();material.dispose()}
    renderer.dispose()
    delete canvas.dataset.clip
  }
  return {play,draw,dispose}
}
