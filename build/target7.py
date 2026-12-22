from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import CMYKColor
c=Canvas('docs/PressTarget.pdf',pagesize=(1080,1440))
c.setTitle('Folio 7 press test sheet')
def ink(i,p=1):
 c.setFillColorCMYK(*[p if j==i else 0 for j in range(4)])
def label(x,y,s,size=14):
 ink(3);c.setFont('Helvetica',size);c.drawString(x,y,s)
for x in [35,1045]:
 for y in [35,1405]:
  for i in range(4):
   c.setStrokeColorCMYK(*[1 if j==i else 0 for j in range(4)])
   c.setLineWidth(.25)
   c.line(x-18,y,x+18,y);c.line(x,y-18,x,y+18);c.circle(x,y,10)
label(65,1330,'FOLIO   /   PRESS CONTROL     7.0',34)
label(65,1295,'15 x 20 inches    /    DeviceCMYK    /    Output at 100%    /    Calibration aid only',17)
values=[0,1,2,3,5,10,20,25,30,40,50,60,70,75,80,90,95,97,98,99,100]
for j,v in enumerate(values):
 x=136+42*j
 label(x+4,1220,str(v),13)
 for i in range(4):
  y=1150-i*80;ink(i,v/100);c.rect(x,y,40,61,stroke=0,fill=1)
for i,s in enumerate('CMYK'):label(68,1170-i*80,s,20)
label(65,845,'Positive and reverse detail',22)
for i,size in enumerate([5,6,7,8,9,10,12,14]):
 y=802-i*24
 label(65,y,f'{size} pt   0123456789   Folio Press Pro',size)
 ink(3);c.rect(575,y-5,420,22,fill=1,stroke=0);ink(3,0);c.setFont('Helvetica',size);c.drawString(600,y,f'{size} pt   0123456789   Folio Press Pro')
for i,w in enumerate([.1,.2,.25,.35,.5,.75,1,1.5]):
 y=575-i*24;label(65,y,str(w)+' pt');c.setLineWidth(w);c.line(160,y,990,y)
label(65,340,'Measure this rule at 250 mm',17)
c.setLineWidth(.5);c.line(65,309,65+250*72/25.4,309)
for i in range(26):
 x=65+i*10*72/25.4;c.line(x,309,x,298)
for j,s in enumerate(['Job / date / press / stock','Plate and paper readings at 25%, 50%, 75%','Solid density C / M / Y / K','Register / polarity / operator']):
 label(65,240-j*45,s);c.line(395,240-j*45,980,240-j*45)
c.save()
