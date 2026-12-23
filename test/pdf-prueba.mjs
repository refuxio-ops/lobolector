// Crea un PDF de ejemplo con datos ficticios: node test/pdf-prueba.mjs salida.pdf
import fs from 'fs';import{PDFDocument,StandardFonts,rgb,degrees}from'pdf-lib';
const d=await PDFDocument.create(),b=await d.embedFont(StandardFonts.HelveticaBold),h=await d.embedFont(StandardFonts.Helvetica);
let p=d.addPage([595,842]);const t=(s,y,f=h,size=12)=>p.drawText(s,{x:60,y:842-y,size,font:f});
t('FACTURA 2026/014',80,b,22);t('Cliente: Librería Ñandú, A Coruña',120);t('Importe total: 125,50 €',138);t('DATO SECRETO 1234',156);
const c=d.getForm().createTextField('nombre');c.addToPage(p,{x:60,y:520,width:240,height:22});
p=d.addPage([842,595]);p.drawText('Página apaisada',{x:60,y:500,size:16,font:h});
p=d.addPage([595,842]);p.setRotation(degrees(90));p.drawText('Página girada',{x:80,y:60,size:16,font:h,rotate:degrees(90)});
fs.writeFileSync(process.argv[2],await d.save());
