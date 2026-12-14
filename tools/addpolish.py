import sys,re
P=open('/home/claude/english-time-games/tools/polish.html').read().strip()
for f in sys.argv[1:]:
    s=open(f).read()
    s=re.sub(r'<style id="polish">.*?</script>\n?(<script id="polish-scroll">.*?</script>\n?)?(<script id="polish-speech">.*?</script>\n?)?','',s,flags=re.S)
    i=s.rfind('</body>'); s=s[:i]+P+'\n'+s[i:]; open(f,'w').write(s)
    print(f,'ok')
