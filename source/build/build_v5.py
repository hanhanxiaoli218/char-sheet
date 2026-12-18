import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V5 = os.path.join(ROOT, 'v5')
html = open(os.path.join(V5, 'index.html'), encoding='utf-8').read()
def js(n): return open(os.path.join(V5, n), encoding='utf-8').read()
bundle = '\n<script>\n%s\n</script>\n<script>\n%s\n</script>\n' % (js('data.js'), js('app.js'))
html2 = re.sub(r'<script src="data\.js"></script>\s*<script src="app\.js"></script>', lambda m: bundle, html)
assert 'src="app.js"' not in html2
os.makedirs(os.path.join(ROOT, 'dist5'), exist_ok=True)
open(os.path.join(ROOT, 'dist5', 'index.html'), 'w', encoding='utf-8').write(html2)
print('dist5/index.html', round(os.path.getsize(os.path.join(ROOT, 'dist5', 'index.html')) / 1024, 1), 'KB')
