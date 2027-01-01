"""Small previews of our own Blender lighting study, while the WebGL context loads."""
import argparse
from pathlib import Path
from PIL import Image

def main():
    cli=argparse.ArgumentParser()
    cli.add_argument('--study',type=Path,default=Path('review/03-light'))
    cli.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[2]/'docs/le-quartier/assets/arrival')
    args=cli.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    for name,key in [('midday','noon'),('blue-hour','evening'),('midnight','night')]:
        with Image.open(args.study/(name+'.png')) as im:
            assert im.width*9==16*im.height
            preview=im.convert('RGB').resize((960,540),Image.Resampling.LANCZOS)
            out=args.output/(key+'.webp')
            preview.save(out,quality=78,method=5)
            print(out,out.stat().st_size)
if __name__=='__main__':main()
