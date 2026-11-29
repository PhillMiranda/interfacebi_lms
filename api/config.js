// Entrega ao navegador só a configuração pública, lida das variáveis de ambiente da Vercel.
// Nenhuma chave fica no código. A chave publishable/anon é pública por natureza; o acesso é controlado pelo RLS.
export default function handler(req, res) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    res.status(500).json({ erro: 'Configure SUPABASE_URL e SUPABASE_ANON_KEY nas variáveis de ambiente da Vercel.' });
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json({
    supabaseUrl,
    supabaseAnonKey,
    instituicaoPadrao: process.env.LMS_INSTITUICAO_PADRAO || null
  });
}
