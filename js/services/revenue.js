const DEFAULT_GLOVO_COMMISSION_RATE = 0.3;

export function calculateGlovoNet(glovoGross, commissionRate = DEFAULT_GLOVO_COMMISSION_RATE) {
    return (glovoGross || 0) * (1 - commissionRate);
}

export function calculateEffectiveRevenue(totalRevenue, glovoGross, commissionRate = DEFAULT_GLOVO_COMMISSION_RATE) {
    return (totalRevenue || 0) - ((glovoGross || 0) - calculateGlovoNet(glovoGross, commissionRate));
}

export function calculateCashDesk(totalRevenue, cardRevenue, glovoGross, commissionRate = DEFAULT_GLOVO_COMMISSION_RATE) {
    return calculateEffectiveRevenue(totalRevenue, glovoGross, commissionRate) - (cardRevenue || 0) - calculateGlovoNet(glovoGross, commissionRate);
}
