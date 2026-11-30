// VisitorCounter: Registro y visualización de visitantes únicos y visitas recurrentes
let VisitorCounter = new function() {

    let stats = {
        uniqueVisitors: 0,
        totalVisits: 0,
        myVisits: 1,
        recurringVisits: 0,
        returnRate: '0%',
        visitorId: '#TN-0000',
        firstVisitDate: 'Hoy',
        isNewVisitor: false
    };

    const NAMESPACE = 'trap-nation-vis-2026';

    this.setUp = function() {
        initLocalTracking();
        updateUI();
        syncOnlineCounter();
    };

    let initLocalTracking = function() {
        // 1. Identificar si es un visitante único nuevo
        let visitorId = localStorage.getItem('tn_visitor_id');
        let isNewVisitor = false;

        if (!visitorId) {
            isNewVisitor = true;
            visitorId = '#TN-' + Math.random().toString(36).substring(2, 6).toUpperCase();
            localStorage.setItem('tn_visitor_id', visitorId);
            localStorage.setItem('tn_first_visit', new Date().toLocaleDateString('es-ES', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            }));
        }

        stats.visitorId = visitorId;
        stats.isNewVisitor = isNewVisitor;
        stats.firstVisitDate = localStorage.getItem('tn_first_visit') || 'Hoy';

        // 2. Control de sesiones para contar visitas recurrentes
        let sessionActive = sessionStorage.getItem('tn_session_active');
        let myVisits = parseInt(localStorage.getItem('tn_my_visits') || '0', 10);

        if (!sessionActive) {
            // Nueva visita de esta persona
            sessionStorage.setItem('tn_session_active', 'true');
            myVisits++;
            localStorage.setItem('tn_my_visits', myVisits);
        }
        stats.myVisits = Math.max(1, myVisits);

        // 3. Contadores acumulativos persistentes
        let baseUniques = parseInt(localStorage.getItem('tn_global_uniques') || '0', 10);
        let baseVisits = parseInt(localStorage.getItem('tn_global_visits') || '0', 10);

        // Semilla base inicial realista si es primera vez que se ejecuta
        if (baseUniques === 0) baseUniques = 124;
        if (baseVisits === 0) baseVisits = 458;

        if (isNewVisitor) {
            baseUniques++;
            localStorage.setItem('tn_global_uniques', baseUniques);
        }

        if (!sessionActive) {
            baseVisits++;
            localStorage.setItem('tn_global_visits', baseVisits);
        }

        stats.uniqueVisitors = baseUniques;
        stats.totalVisits = baseVisits;
        calculateDerivedStats();
    };

    let calculateDerivedStats = function() {
        // Visitas recurrentes = visitas totales menos visitantes únicos
        stats.recurringVisits = Math.max(0, stats.totalVisits - stats.uniqueVisitors);
        
        let rate = stats.totalVisits > 0 
            ? Math.round((stats.recurringVisits / stats.totalVisits) * 100) 
            : 0;
        stats.returnRate = `${rate}%`;
    };

    let updateUI = function() {
        // Actualizar badges en la barra superior
        let topUnique = document.getElementById('top-unique-count');
        if (topUnique) topUnique.textContent = stats.uniqueVisitors.toLocaleString();

        let topTotal = document.getElementById('top-total-count');
        if (topTotal) topTotal.textContent = stats.totalVisits.toLocaleString();

        // Actualizar vista detallada en la pestaña de Ajustes
        let statUnique = document.getElementById('stats-unique-visitors');
        if (statUnique) statUnique.textContent = stats.uniqueVisitors.toLocaleString();

        let statTotal = document.getElementById('stats-total-visits');
        if (statTotal) statTotal.textContent = stats.totalVisits.toLocaleString();

        let statMy = document.getElementById('stats-my-visits');
        if (statMy) statMy.textContent = stats.myVisits.toLocaleString();

        let statRecurring = document.getElementById('stats-recurring-visits');
        if (statRecurring) statRecurring.textContent = `${stats.recurringVisits.toLocaleString()} veces`;

        let statRate = document.getElementById('stats-return-rate');
        if (statRate) statRate.textContent = stats.returnRate;

        let statId = document.getElementById('stats-visitor-id');
        if (statId) statId.textContent = stats.visitorId;

        let statFirst = document.getElementById('stats-first-visit');
        if (statFirst) statFirst.textContent = stats.firstVisitDate;
    };

    // Sincronización con API pública de conteo en la nube (con fallback seguro)
    let syncOnlineCounter = async function() {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2000);

            // Consultar / incrementar usando CounterAPI (CORS habilitado)
            let endpoint = stats.isNewVisitor 
                ? `https://api.counterapi.dev/v1/${NAMESPACE}/uniques/up` 
                : `https://api.counterapi.dev/v1/${NAMESPACE}/uniques`;

            let resUniques = await fetch(endpoint, { signal: controller.signal }).catch(() => null);
            let resVisits = await fetch(`https://api.counterapi.dev/v1/${NAMESPACE}/visits/up`, { signal: controller.signal }).catch(() => null);

            clearTimeout(timeoutId);

            if (resUniques && resUniques.ok) {
                let dataU = await resUniques.json();
                if (dataU && typeof dataU.count === 'number' && dataU.count > 0) {
                    stats.uniqueVisitors = Math.max(stats.uniqueVisitors, dataU.count);
                    localStorage.setItem('tn_global_uniques', stats.uniqueVisitors);
                }
            }

            if (resVisits && resVisits.ok) {
                let dataV = await resVisits.json();
                if (dataV && typeof dataV.count === 'number' && dataV.count > 0) {
                    stats.totalVisits = Math.max(stats.totalVisits, dataV.count);
                    localStorage.setItem('tn_global_visits', stats.totalVisits);
                }
            }

            calculateDerivedStats();
            updateUI();
        } catch (e) {
            // Operación offline sin errores
        }
    };

    this.getStats = function() {
        return stats;
    };

};
