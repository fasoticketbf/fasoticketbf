import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Ticket } from 'lucide-react';

export default function TransportReservation() {
  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4 max-w-3xl text-center">
        <Link to="/transport" className="inline-flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-8">
          <ArrowLeft className="h-5 w-5" />
          Retour
        </Link>

        <div className="bg-festival-dark rounded-xl p-12 border border-festival-yellow/30">
          <div className="w-20 h-20 bg-festival-yellow/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <Ticket className="h-10 w-10 text-festival-yellow" />
          </div>
          
          <h2 className="text-2xl font-bold text-white mb-4">🚧 Réservation en cours de développement</h2>
          
          <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-6 mb-8">
            <div className="flex gap-3">
              <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
              <div className="text-left text-gray-300">
                <p className="font-bold text-festival-yellow mb-2">Cette fonctionnalité sera bientôt disponible</p>
                <p className="text-sm">
                  La réservation de billets de transport en ligne sera disponible très prochainement.
                  En attendant, vous pouvez consulter les trajets et horaires disponibles sur la page de chaque société.
                </p>
              </div>
            </div>
          </div>

          <Link
            to="/transport"
            className="inline-block bg-festival-yellow text-festival-black px-8 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
          >
            Voir les sociétés de transport
          </Link>
        </div>
      </div>
    </div>
  );
}