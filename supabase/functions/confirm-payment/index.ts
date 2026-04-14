import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface ConfirmPaymentData {
  transaction_id: string
  numero_depot: string
  tarif_id: string
  email: string
  nom_structure: string
  telephone: string
  numero_paiement: string
  nom_paiement: string
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ success: false, error: 'Méthode non autorisée' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 405 }
    )
  }

  try {
    const data = await req.json() as ConfirmPaymentData

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { data: result, error: rpcError } = await supabase.rpc('verifier_paiement_organisateur', {
      p_transaction_id: data.transaction_id,
      p_numero_depot: data.numero_depot,
      p_tarif_id: data.tarif_id,
      p_email_organisateur: data.email,
      p_nom_structure: data.nom_structure,
      p_telephone: data.telephone,
      p_numero_paiement: data.numero_paiement,
      p_nom_paiement: data.nom_paiement
    })

    if (rpcError) throw rpcError

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('❌ Erreur:', error.message)
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})