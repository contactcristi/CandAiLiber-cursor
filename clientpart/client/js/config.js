// Client Booking Configuration
window.CLIENT_CONFIG = {
    provider: {
        id: 'cristi',
        name: 'Salon Cristi',
        description: 'Salon de înfrumusețare premium',
        contact: {
            phone: '0730123456',
            email: 'contact@salon-cristi.ro',
            address: 'Str. Frumoasă Nr. 25, Bucuresti'
        },
        business_hours: {
            start_hour: 9,
            end_hour: 19,
            days: [
                'monday',
                'tuesday',
                'wednesday',
                'thursday',
                'friday',
                'saturday'
            ]
        },
        booking_settings: {
            min_advance_hours: 2,
            max_advance_days: 14,
            default_duration: 60,
            time_slot_step: 5
        }
    },
    services: [
        {
            id: 'tuns_clasic',
            name: 'Tuns Clasic',
            description: 'Tuns clasic bărbătesc cu forfecă și mașină',
            duration: 30,
            price: 45,
            currency: 'RON',
            active: true,
            category: 'TUNS'
        },
        {
            id: 'tuns_modern',
            name: 'Tuns Modern',
            description: 'Tuns modern cu styling și finisare',
            duration: 45,
            price: 65,
            currency: 'RON',
            active: true,
            category: 'TUNS'
        },
        {
            id: 'barba_aranjare',
            name: 'Aranjare Barbă',
            description: 'Aranjare și conturare barbă',
            duration: 20,
            price: 30,
            currency: 'RON',
            active: true,
            category: 'BARBA'
        },
        {
            id: 'barba_complet',
            name: 'Barbă Completă',
            description: 'Serviciu complet barbă cu ceară și styling',
            duration: 35,
            price: 50,
            currency: 'RON',
            active: true,
            category: 'BARBA'
        },
        {
            id: 'pachet_complet',
            name: 'Pachet Complet',
            description: 'Tuns + barbă + styling complet',
            duration: 75,
            price: 90,
            currency: 'RON',
            active: true,
            category: 'PACHET'
        },
        {
            id: 'styling_par',
            name: 'Styling Păr',
            description: 'Styling profesional cu produse premium',
            duration: 25,
            price: 35,
            currency: 'RON',
            active: true,
            category: 'STYLING'
        },
        {
            id: 'spalare_masaj',
            name: 'Spălare + Masaj',
            description: 'Spălare cu șampon premium și masaj scalp',
            duration: 15,
            price: 25,
            currency: 'RON',
            active: true,
            category: 'SPALARE'
        },
        {
            id: 'tratament_par',
            name: 'Tratament Păr',
            description: 'Tratament regenerant pentru păr',
            duration: 40,
            price: 70,
            currency: 'RON',
            active: true,
            category: 'TRATAMENT'
        }
    ]
};

console.log('[Config] Client configuration loaded with', window.CLIENT_CONFIG.services.length, 'services');
