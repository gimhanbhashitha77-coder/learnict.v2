(()=>{
const boxes=[...document.querySelectorAll('#section-convert input')],msg=document.getElementById('convMsg');
const PRE={2:'0b',8:'0o',10:'',16:'0x'},OK={2:/^[01]+$/,8:/^[0-7]+$/,10:/^\d+$/,16:/^[0-9a-f]+$/i};
boxes.forEach(box=>box.addEventListener('input',()=>{
const base=+box.dataset.base,text=box.value.replace(/\s/g,''),good=OK[base].test(text)&&text.length<=128;
msg.textContent=text&&!good?'Invalid digits for base '+base+' (whole numbers only).':'';
boxes.forEach(o=>{if(o!==box)o.value=good?BigInt(PRE[base]+text).toString(+o.dataset.base).toUpperCase():''})}));
document.getElementById('convClear').addEventListener('click',()=>{boxes.forEach(b=>b.value='');msg.textContent=''});
})();
