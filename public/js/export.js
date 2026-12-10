window.BriefExport = {
  async copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const el=document.createElement('textarea');el.value=text;document.body.appendChild(el);el.select();const ok=document.execCommand('copy');el.remove();return ok; } },
  download(name,text) { const blob=new Blob([text],{type:'text/markdown;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url); }
};
