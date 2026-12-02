import re,sys,os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src=root+'/src/'
order=['map_data.js','01_core.js','02_render.js','02d_post.js','02b_models.js','02c_arsenal.js','02e_chars.js','03_audio.js','04_actors.js','04b_grenades.js','05_bots.js','06_game.js','07_ui_input.js','09_skins.js','10_meta_ui.js','11_net.js','08_main.js']
js='\n'.join(open(src+f).read() for f in order)
three=open(root+'/node_modules/three/build/three.min.js').read().replace('</script','<\\/script')
css=open(src+'style.css').read()
html=open(src+'template.html').read()
html=html.replace('{{CSS}}',css).replace('{{THREE}}',three).replace('{{GAME}}',js.replace('</script','<\\/script'))
os.makedirs(root+'/dist',exist_ok=True)
open(root+'/dist/index.html','w').write(html)
print('built',len(html)//1024,'KB')
