import io, os, re, subprocess, tempfile

base = r'C:\Users\Roman\СПО\FindSport\src\main\resources\static'
tmp = r'C:\Users\Roman\AppData\Local\Temp\opencode\jscheck'
os.makedirs(tmp, exist_ok=True)

for name in sorted(os.listdir(base)):
    if not name.endswith('.html'):
        continue
    text = io.open(os.path.join(base, name), encoding='utf-8').read()
    blocks = re.findall(r'<script>(.*?)</script>', text, re.S)
    for index, block in enumerate(blocks):
        path = os.path.join(tmp, f'{name}_{index}.js')
        io.open(path, 'w', encoding='utf-8', newline='').write(block)
        result = subprocess.run(['node', '--check', path], capture_output=True, text=True)
        status = 'OK  ' if result.returncode == 0 else 'FAIL'
        print(f'{status} {name} script#{index}')
        if result.returncode != 0:
            print(result.stderr.splitlines()[0:6])
