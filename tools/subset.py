"""Optional. Subset the three open-source fonts used for this particular edition.
The offline build uses the supplied WOFF2 files without any Python dependencies."""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont
import sys
sources=Path(sys.argv[1])
base=Path(__file__).resolve().parents[1]/'src'
text=''.join(f.read_text() for ext in ('*.js','*.css','*.html') for f in base.glob(ext))
text+=''.join(chr(x) for x in range(32,127))+'０１２３４５６７８９“”‘’《》【】「」一二三四五六七八九十，。？：！（）·％×＋−…'
for filename,name,w in [('market-brush','ink',None),('market-serif','song',800),('song-body','body',540)]:
    f=TTFont(sources/(filename+'.ttf'))
    if w and 'fvar' in f:
        f=instantiateVariableFont(f,{'wght':w},inplace=True)
    miss=''.join(sorted(set(ch for ch in text if '\u4e00'<=ch<='\u9fff' and ord(ch) not in f.getBestCmap())))
    if miss:
        raise ValueError(f'{filename} lacks {miss}. Supply the full source fonts.')
    opt=subset.Options()
    opt.name_IDs=[0,1,2,3,4,5,6,13,14]
    opt.layout_features=['kern','liga']
    sub=subset.Subsetter(options=opt)
    sub.populate(text=text)
    sub.subset(f)
    for i in (1,3,4,6):
        f['name'].setName('OnceUponASticker-'+name,i,3,1,0x409)
    f.flavor='woff2'
    f.save(base/'fonts'/(name+'.woff2'))
    print(name,len(f.getBestCmap()),'missing CJK:',miss)
