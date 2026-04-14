import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface TransactionData {
  transaction_id: string
  amount: number
  phone: string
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
    const { transaction_id, amount, phone } = await req.json() as TransactionData

    console.log('📱 Transaction reçue:', { transaction_id, amount, phone })

    if (!transaction_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'ID de transaction manquant' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    if (!amount || amount <= 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Montant invalide' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    if (!phone) {
      return new Response(
        JSON.stringify({ success: false, error: 'Numéro de téléphone manquant' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Vérifier si la transaction existe déjà
    const { data: existingPayment, error: findPaymentError } = await supabase
      .from('paiements_organisateurs')
      .select('id, organisateur_id, statut')
      .eq('transaction_id', transaction_id)
      .maybeSingle()

    if (findPaymentError) {
      console.error('❌ Erreur recherche paiement:', findPaymentError)
      return new Response(
        JSON.stringify({ success: false, error: 'Erreur lors de la vérification' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      )
    }

    if (existingPayment) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Cette transaction a déjà été utilisée',
          statut: existingPayment.statut
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Vérifier le tarif correspondant au montant
    const { data: tarif, error: findTarifError } = await supabase
      .from('tarifs')
      .select('id, nom, prix, duree_jours')
      .eq('prix', amount)
      .eq('est_actif', true)
      .maybeSingle()

    if (findTarifError) {
      console.error('❌ Erreur recherche tarif:', findTarifError)
    }

    // Vérifier si l'utilisateur existe déjà
    const { data: existingUser, error: findUserError } = await supabase
      .from('profiles')
      .select('id, email, nom_structure, date_expiration')
      .eq('email', `client_${phone}@temp.com`)
      .maybeSingle()

    if (findUserError) {
      console.error('❌ Erreur recherche utilisateur:', findUserError)
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Transaction valide',
        transaction_id: transaction_id,
        amount: amount,
        phone: phone,
        tarif: tarif || null,
        existing_user: existingUser || null,
        needs_registration: !existingUser
      }),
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