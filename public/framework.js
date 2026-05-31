class FillingModel {
    constructor() {
        this.optTemp = 1450;
        this.liquidusTemp = 1150;
        this.coldShutThreshold = 1300;
        this.baseFillTime = 3000;
    }

    calculate(temperature, humidity) {
        const tempFactor = this._tempFactor(temperature);
        const flowFrontTemp = this._flowFrontTemp(temperature, humidity);
        const fillTime = this._fillTime(temperature);
        const fillability = tempFactor * 100;
        const coldShuts = this._coldShuts(temperature, flowFrontTemp);

        return {
            flowFrontTemp: Math.round(flowFrontTemp),
            fillTime: Math.max(1500, fillTime),
            fillability: Math.min(100, Math.max(0, fillability)),
            coldShuts,
            coldShutCount: coldShuts.length,
            coldShutSeverity: coldShuts.length > 0
                ? Math.round(Math.min(1, (this.coldShutThreshold - temperature) / 200) * 100)
                : 0
        };
    }

    _tempFactor(temperature) {
        return Math.max(0, 1 - Math.abs(temperature - this.optTemp) / 500);
    }

    _flowFrontTemp(temperature, humidity) {
        const heatLossRate = 0.08 + (humidity / 100) * 0.04;
        const distanceFactor = 0.85;
        return temperature * distanceFactor - heatLossRate * temperature * (1 - distanceFactor);
    }

    _fillTime(temperature) {
        return this.baseFillTime * (1 + (1500 - temperature) / 1000);
    }

    _coldShuts(temperature, flowFrontTemp) {
        const result = [];
        if (temperature >= this.coldShutThreshold) return result;

        const count = Math.floor((this.coldShutThreshold - temperature) / 50) + 1;
        const severity = Math.min(1, (this.coldShutThreshold - temperature) / 200);

        for (let i = 0; i < count; i++) {
            result.push({
                x1: 320 + Math.random() * 60,
                y1: 280 + i * 25 + Math.random() * 10,
                x2: 480 - Math.random() * 60,
                y2: 280 + i * 25 + Math.random() * 15,
                severity
            });
        }
        return result;
    }
}

class GasModel {
    constructor() {
        this.optHumidity = 12;
        this.wetThreshold = 18;
        this.dryThreshold = 8;
        this.castingArea = 180 * 150;
    }

    calculate(humidity, temperature) {
        const surfaceBubbles = this._surfaceBubbles(humidity);
        const subsurfaceBubbles = this._subsurfaceBubbles(humidity);
        const gasPressure = this._gasPressure(humidity, temperature);
        const porosityRate = this._porosityRate(surfaceBubbles, subsurfaceBubbles);
        const surfaceQuality = this._surfaceQuality(humidity, temperature, porosityRate);

        return {
            surfaceBubbles,
            subsurfaceBubbles,
            totalBubbles: surfaceBubbles.length + subsurfaceBubbles.length,
            avgBubbleSize: this._avgBubbleSize(surfaceBubbles, subsurfaceBubbles),
            porosityRate,
            gasPressure: Math.round(gasPressure * 100) / 100,
            surfaceQuality: Math.min(100, Math.max(0, surfaceQuality)),
            moldCondition: this._moldCondition(humidity)
        };
    }

    _surfaceBubbles(humidity) {
        const bubbles = [];
        if (humidity >= this.dryThreshold) return bubbles;

        const count = Math.floor((this.dryThreshold - humidity) * 4 + 3);
        for (let i = 0; i < count; i++) {
            bubbles.push({
                x: 310 + Math.random() * 180,
                y: 250 + Math.random() * 140,
                r: 1 + Math.random() * 3,
                type: 'surface'
            });
        }
        return bubbles;
    }

    _subsurfaceBubbles(humidity) {
        const bubbles = [];
        if (humidity <= this.wetThreshold) return bubbles;

        const count = Math.floor((humidity - this.wetThreshold) * 3 + 5);
        for (let i = 0; i < count; i++) {
            bubbles.push({
                x: 310 + Math.random() * 180,
                y: 260 + Math.random() * 130,
                r: 4 + Math.random() * 6,
                type: 'subsurface'
            });
        }
        return bubbles;
    }

    _gasPressure(humidity, temperature) {
        const vaporPressure = humidity * 0.12;
        const thermalExpansion = (temperature - 1000) * 0.002;
        return vaporPressure + thermalExpansion;
    }

    _porosityRate(surfaceBubbles, subsurfaceBubbles) {
        let totalArea = 0;
        surfaceBubbles.forEach(b => { totalArea += Math.PI * b.r * b.r; });
        subsurfaceBubbles.forEach(b => { totalArea += Math.PI * b.r * b.r; });
        return Math.round((totalArea / this.castingArea) * 10000) / 100;
    }

    _avgBubbleSize(surfaceBubbles, subsurfaceBubbles) {
        const all = [...surfaceBubbles, ...subsurfaceBubbles];
        if (all.length === 0) return 0;
        const sum = all.reduce((acc, b) => acc + b.r, 0);
        return Math.round((sum / all.length) * 10) / 10;
    }

    _surfaceQuality(humidity, temperature, porosityRate) {
        const humFactor = Math.max(0, 1 - Math.abs(humidity - this.optHumidity) / 20);
        const tempFactor = Math.max(0, 1 - Math.abs(temperature - 1450) / 500);
        const porosityPenalty = Math.min(30, porosityRate * 10);
        return (humFactor * 0.7 + tempFactor * 0.3) * 100 - porosityPenalty;
    }

    _moldCondition(humidity) {
        if (humidity < this.dryThreshold) return '过干-粉化';
        if (humidity > this.wetThreshold) return '过湿-发气';
        return '适宜';
    }
}

class SolidificationModel {
    constructor() {
        this.optTemp = 1450;
        this.baseSolidifyTime = 5000;
    }

    calculate(temperature, humidity, fillingResult, gasResult) {
        const solidifyTime = this._solidifyTime(temperature, humidity);
        const shrinkage = this._shrinkage(temperature);
        const integrity = this._integrity(temperature, humidity, fillingResult, gasResult);
        const cracks = this._cracks(integrity);

        return {
            solidifyTime: Math.max(2000, solidifyTime),
            shrinkage: Math.round(shrinkage * 100) / 100,
            integrity: Math.min(100, Math.max(0, integrity)),
            crackCount: cracks.length,
            cracks
        };
    }

    _solidifyTime(temperature, humidity) {
        return this.baseSolidifyTime
            * (1 + (this.optTemp - temperature) / 1000)
            * (1 + humidity / 30);
    }

    _shrinkage(temperature) {
        const baseShrinkage = 2.0;
        const tempExcess = Math.max(0, temperature - this.optTemp) / 200;
        return baseShrinkage + tempExcess * 0.5;
    }

    _integrity(temperature, humidity, fillingResult, gasResult) {
        const tempFactor = Math.max(0, 1 - Math.abs(temperature - this.optTemp) / 500);
        const humFactor = Math.max(0, 1 - Math.abs(humidity - 12) / 20);
        const fillPenalty = (100 - fillingResult.fillability) * 0.3;
        const porosityPenalty = gasResult.porosityRate * 5;
        return (tempFactor * 0.6 + humFactor * 0.4) * 100 - fillPenalty - porosityPenalty;
    }

    _cracks(integrity) {
        const result = [];
        if (integrity >= 60) return result;

        const count = Math.floor((60 - integrity) / 10);
        for (let i = 0; i < count; i++) {
            const startX = 300 + Math.random() * 200;
            const startY = 200 + Math.random() * 200;
            result.push({ points: this._generateCrackPoints(startX, startY) });
        }
        return result;
    }

    _generateCrackPoints(startX, startY) {
        const points = [{ x: startX, y: startY }];
        let x = startX, y = startY;
        const length = 20 + Math.random() * 50;
        const angle = Math.random() * Math.PI * 2;

        for (let i = 0; i < length; i += 5) {
            x += Math.cos(angle + (Math.random() - 0.5)) * 5;
            y += Math.sin(angle + (Math.random() - 0.5)) * 5;
            points.push({ x, y });
        }
        return points;
    }
}

class AncientCastingFramework {
    constructor() {
        this.filling = new FillingModel();
        this.gas = new GasModel();
        this.solidification = new SolidificationModel();
        this.version = '1.0.0';
    }

    simulate(temperature, humidity) {
        const fillingResult = this.filling.calculate(temperature, humidity);
        const gasResult = this.gas.calculate(humidity, temperature);
        const solidificationResult = this.solidification.calculate(
            temperature, humidity, fillingResult, gasResult
        );

        const bubbles = [...gasResult.surfaceBubbles, ...gasResult.subsurfaceBubbles];

        return {
            filling: {
                flowFrontTemp: fillingResult.flowFrontTemp,
                fillTime: fillingResult.fillTime,
                fillability: fillingResult.fillability,
                coldShutCount: fillingResult.coldShutCount,
                coldShutSeverity: fillingResult.coldShutSeverity
            },
            gas: {
                surfaceBubbles: gasResult.surfaceBubbles.length,
                subsurfaceBubbles: gasResult.subsurfaceBubbles.length,
                totalBubbles: gasResult.totalBubbles,
                avgBubbleSize: gasResult.avgBubbleSize,
                porosityRate: gasResult.porosityRate,
                gasPressure: gasResult.gasPressure,
                surfaceQuality: gasResult.surfaceQuality,
                moldCondition: gasResult.moldCondition
            },
            solidification: {
                solidifyTime: solidificationResult.solidifyTime,
                shrinkage: solidificationResult.shrinkage,
                integrity: solidificationResult.integrity,
                crackCount: solidificationResult.crackCount
            },
            defects: {
                bubbles,
                coldShuts: fillingResult.coldShuts,
                cracks: solidificationResult.cracks
            },
            summary: {
                integrity: solidificationResult.integrity,
                surfaceQuality: gasResult.surfaceQuality,
                fillTime: fillingResult.fillTime,
                solidifyTime: solidificationResult.solidifyTime,
                porosityRate: gasResult.porosityRate
            }
        };
    }

    serialize(result) {
        return {
            integrity: Math.round(result.summary.integrity),
            surfaceQuality: Math.round(result.summary.surfaceQuality),
            fillTime: Math.round(result.summary.fillTime),
            solidifyTime: Math.round(result.summary.solidifyTime),
            filling: {
                flowFrontTemp: result.filling.flowFrontTemp,
                fillTime: result.filling.fillTime,
                fillability: result.filling.fillability,
                coldShutCount: result.filling.coldShutCount,
                coldShutSeverity: result.filling.coldShutSeverity
            },
            gas: {
                surfaceBubbles: result.gas.surfaceBubbles,
                subsurfaceBubbles: result.gas.subsurfaceBubbles,
                totalBubbles: result.gas.totalBubbles,
                avgBubbleSize: result.gas.avgBubbleSize,
                porosityRate: result.gas.porosityRate,
                gasPressure: result.gas.gasPressure,
                surfaceQuality: Math.round(result.gas.surfaceQuality),
                moldCondition: result.gas.moldCondition
            },
            solidification: {
                solidifyTime: result.solidification.solidifyTime,
                shrinkage: result.solidification.shrinkage,
                integrity: Math.round(result.solidification.integrity),
                crackCount: result.solidification.crackCount
            }
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AncientCastingFramework, FillingModel, GasModel, SolidificationModel };
}
