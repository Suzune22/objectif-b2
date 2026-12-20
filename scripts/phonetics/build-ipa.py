import json, glob, re, sys
"""
Génère scripts/vocab-src/ipa.json : la phonétique (API, anglais britannique) de chaque mot du vocabulaire.
Sources (libres) à télécharger dans un dossier, passé en argument :
  - Britfone (anglais britannique) : https://github.com/JoseLlarena/Britfone  → britfone.csv
  - CMU Pronouncing Dictionary (secours, converti en britannique) : https://github.com/cmusphinx/cmudict → cmudict.dict
  - manual.json (ce dossier) : mots techniques et noms propres transcrits à la main.
Usage : python3 scripts/phonetics/build-ipa.py /chemin/vers/dictionnaires   puis   npm run data:build
"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
DICTS = sys.argv[1] if len(sys.argv) > 1 else '.'
# --- Britfone (anglais britannique, notation proche des dictionnaires Oxford/Cambridge)
brit = {}
for line in open(os.path.join(DICTS, 'britfone.csv'), encoding='utf8'):
    if ',' not in line: continue
    k, v = line.rstrip('\n').split(',', 1)
    k = re.sub(r'\(\d+\)$', '', k.strip()).lower()
    brit.setdefault(k, v.strip().split())
# --- CMU (anglais américain) en secours
A = {'AA':'ɑː','AE':'æ','AH':'ʌ','AO':'ɔː','AW':'aʊ','AY':'aɪ','EH':'e','ER':'ɜː','EY':'eɪ','IH':'ɪ','IY':'iː','OW':'əʊ','OY':'ɔɪ','UH':'ʊ','UW':'uː',
     'B':'b','CH':'tʃ','D':'d','DH':'ð','F':'f','G':'ɡ','HH':'h','JH':'dʒ','K':'k','L':'l','M':'m','N':'n','NG':'ŋ','P':'p','R':'r','S':'s','SH':'ʃ','T':'t','TH':'θ','V':'v','W':'w','Y':'j','Z':'z','ZH':'ʒ'}
cmu = {}
for line in open(os.path.join(DICTS, 'cmudict.dict'), encoding='latin-1'):
    p = line.split('#')[0].split()
    if not p: continue
    k = re.sub(r'\(\d+\)$', '', p[0]).lower()
    if k in cmu: continue
    out = []
    for ph in p[1:]:
        m = re.match(r'([A-Z]+)(\d?)', ph); base, st = m.group(1), m.group(2)
        sym = A[base]
        if base == 'AH' and st == '0': sym = 'ə'
        if base == 'ER' and st == '0': sym = 'ə'
        if base == 'AA': sym = 'ɒ'          # « lot » britannique (l'américain dit ɑː)
        if base == 'IY' and st == '0': sym = 'i'
        if base == 'UW' and st == '0': sym = 'u'
        out.append(('ˈ' if st == '1' else 'ˌ' if st == '2' else '') + sym)
        # « ER » devant une voyelle : le r se prononce (refinery /rɪˈfaɪnəri/).
        if base == 'ER' and len(out) >= 1: out[-1] = out[-1] + '\0R'
    isv = lambda p: bool(re.search(r'[aeiouɑɒæʌɔəɜɪʊ]', p.lstrip('ˈˌ')))
    tmp = []
    for i, p in enumerate(out):
        if p.endswith('\0R'):
            tmp.append(p[:-2])
            if i + 1 < len(out) and isv(out[i+1]): tmp.append('r')
        else: tmp.append(p)
    out = tmp
    # Anglais britannique : pas de « r » après une voyelle, sauf devant une voyelle.
    fixed = []
    for i, p in enumerate(out):
        if p.lstrip('ˈˌ') == 'r' and i > 0 and isv(out[i-1]) and (i + 1 == len(out) or not isv(out[i+1])):
            prev = fixed[-1]
            core = prev.lstrip('ˈˌ'); mark = prev[:len(prev)-len(core)]
            fixed[-1] = mark + {'ɒ':'ɑː','ɔː':'ɔː','ɪ':'ɪə','e':'eə','ʊ':'ʊə','aɪ':'aɪə','aʊ':'aʊə','ə':'ə','ɜː':'ɜː'}.get(core, core)
            continue
        fixed.append(p)
    cmu[k] = fixed
VOW = re.compile(r'[aeiouɑɒæʌɔəɜɪʊɛ]')
CONS = ['p','b','t','d','k','ɡ','f','v','θ','ð','s','z','ʃ','ʒ','h','m','n','l','r','w','tʃ','dʒ']
ONSET2 = {('s',x) for x in 'ptkmnlwf'} | {(a,b) for a in ['p','b','t','d','k','ɡ','f','θ','ʃ'] for b in ['r','l','w'] if (a, b) != ('d', 'w')} | {(c,'j') for c in CONS}
def place_stress(phs):
    """Phonèmes (accent collé à la voyelle) → accent placé au début de la syllabe, comme dans les dictionnaires."""
    phs = [p.replace('ɐ', 'ʌ').replace('ɹ', 'r').replace('ɛ', 'e').replace('g', 'ɡ') for p in phs]
    res = list(phs)
    for i, p in enumerate(phs):
        if p[0] in 'ˈˌ':
            mark, core = p[0], p[1:]
            j = i
            while j > 0 and not VOW.search(phs[j-1].lstrip('ˈˌ')): j -= 1
            cons = phs[j:i]
            if j == 0: k = 0
            elif len(cons) >= 2 and (cons[-2], cons[-1]) in ONSET2: k = i - 2
            elif len(cons) >= 1: k = i - 1
            else: k = i
            res[i] = core
            res[k] = mark + res[k].lstrip('ˈˌ') if k != i else mark + core
    out = ''.join(res)
    # Mot d'une seule syllabe : pas de marque d'accent (usage des dictionnaires).
    if len([p for p in phs if VOW.search(p.lstrip('ˈˌ'))]) <= 1: out = out.replace('ˈ', '').replace('ˌ', '')
    return out
LETTERS = {'a':'eɪ','b':'biː','c':'siː','d':'diː','e':'iː','f':'ef','g':'dʒiː','h':'eɪtʃ','i':'aɪ','j':'dʒeɪ','k':'keɪ','l':'el','m':'em','n':'en','o':'əʊ','p':'piː','q':'kjuː','r':'ɑː','s':'es','t':'tiː','u':'juː','v':'viː','w':'ˈdʌbəljuː','x':'eks','y':'waɪ','z':'zed'}
NUM = {'3d':'ˌθriː ˈdiː','6':'sɪks','2':'tuː'}
MANUAL = json.load(open(os.path.join(HERE, 'manual.json'), encoding='utf8'))
def lookup(t):
    if t in brit: return place_stress(brit[t])
    if t in cmu: return place_stress(cmu[t])
    return None
def word_ipa(t):
    raw = t.strip(".,'’()+")
    if raw in MANUAL: return MANUAL[raw], 'manual'
    if raw.lower() in MANUAL: return MANUAL[raw.lower()], 'manual'
    if raw.lower() in NUM: return NUM[raw.lower()], 'manual'
    # Sigle en capitales (EIA, HSE) : épelé, accent sur la dernière lettre.
    base = raw[:-1] if raw.endswith('s') and raw[:-1].isupper() else raw
    if base.isupper() and 2 <= len(base) <= 5 and base.isalpha() and lookup(raw.lower()) is None or (base.isupper() and len(base) <= 3 and base.isalpha()):
        ls = [LETTERS[c.lower()] for c in base]
        out = ' '.join(ls[:-1]) + ' ˈ' + ls[-1].lstrip('ˈ') if len(ls) > 1 else ls[0]
        if raw.endswith('s') and raw != base: out += 'z'
        return out, 'acro'
    t = raw.lower()
    r = lookup(t)
    if r: return r, 'brit' if t in brit else 'cmu'
    if t.endswith("'s") and lookup(t[:-2]): return lookup(t[:-2]) + 'z', 'cmu'
    # Mot composé : deux mots connus collés (backfilling = back + filling).
    for i in range(3, len(t) - 2):
        a, b = lookup(t[:i]), lookup(t[i:])
        if a and b:
            a0 = a.replace('ˈ', '').replace('ˌ', '')
            # Préfixe savant (hydro-, geo-, bio-, electro-…) : l'accent principal reste sur le second mot.
            if a0.endswith('əʊ') or a0.endswith('ə'): return 'ˌ' + a0 + (b if 'ˈ' in b else 'ˈ' + b), 'split'
            return 'ˈ' + a0 + b.replace('ˈ', 'ˌ'), 'split'
    return None, None
words = set()
for f in glob.glob(os.path.join(ROOT, 'src/data/vocab/*.json')):
    for w in json.load(open(f))['words']: words.add(w['w'])
out, miss = {}, []
from collections import Counter
src = Counter()
for w in sorted(words):
    toks = [x for x in re.split(r'[\s/]+', w.replace('-', ' ')) if x]
    parts = []
    for t in toks:
        ipa, s = word_ipa(t)
        if not ipa: parts = None; break
        src[s] += 1
        # Un seul accent principal par mot ; dans une expression, l'accent des petits mots est retiré.
        if len(toks) > 1 and t.lower() in {'a','an','the','of','to','for','in','on','at','by','as','and','or','with','from'}: ipa = ipa.replace('ˈ','').replace('ˌ','')
        # Un seul accent principal par mot.
        i1 = ipa.find('ˈ')
        if i1 >= 0: ipa = ipa[:i1+1] + ipa[i1+1:].replace('ˈ', 'ˌ')
        parts.append(ipa)
    if parts: out[w] = '/' + ' '.join(parts) + '/'
    else: miss.append(w)
json.dump(out, open(os.path.join(ROOT, 'scripts/vocab-src/ipa.json'),'w',encoding='utf8'), ensure_ascii=False, indent=0, sort_keys=True)
print(len(out), 'avec phonétique ;', len(miss), 'sans ;', src)
print('manquants:', miss)
