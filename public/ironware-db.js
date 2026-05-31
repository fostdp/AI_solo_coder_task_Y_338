const AncientIronwareDatabase = {
    version: '1.0.0',
    types: {
        cauldron: {
            name: '青铜鼎',
            category: '礼器',
            era: '商周',
            description: '古代祭祀礼器，工艺要求极高',
            moldComplexity: 5,
            baseParams: {
                recommendedTemp: 1450,
                recommendedHumidity: 12,
                minIntegrity: 90,
                minSurfaceQuality: 85,
                fillTimeMultiplier: 1.5,
                solidifyTimeMultiplier: 1.3
            },
            moldShape: 'cauldron',
            typicalDefects: ['气孔', '冷隔', '缩孔']
        },
        sword: {
            name: '铁剑',
            category: '兵器',
            era: '战国-汉',
            description: '格斗兵器，需兼顾硬度与韧性',
            moldComplexity: 4,
            baseParams: {
                recommendedTemp: 1480,
                recommendedHumidity: 10,
                minIntegrity: 95,
                minSurfaceQuality: 80,
                fillTimeMultiplier: 0.8,
                solidifyTimeMultiplier: 1.1
            },
            moldShape: 'sword',
            typicalDefects: ['裂纹', '气孔', '夹渣']
        },
        plow: {
            name: '铁犁',
            category: '农具',
            era: '春秋-汉',
            description: '农业生产工具，耐磨耐用',
            moldComplexity: 2,
            baseParams: {
                recommendedTemp: 1400,
                recommendedHumidity: 14,
                minIntegrity: 80,
                minSurfaceQuality: 60,
                fillTimeMultiplier: 1.0,
                solidifyTimeMultiplier: 0.9
            },
            moldShape: 'plow',
            typicalDefects: ['气孔', '冷隔']
        },
        axe: {
            name: '铁斧',
            category: '工具',
            era: '战国',
            description: '生产工具，需高强度',
            moldComplexity: 3,
            baseParams: {
                recommendedTemp: 1420,
                recommendedHumidity: 11,
                minIntegrity: 85,
                minSurfaceQuality: 70,
                fillTimeMultiplier: 0.9,
                solidifyTimeMultiplier: 1.0
            },
            moldShape: 'axe',
            typicalDefects: ['裂纹', '气孔']
        },
        pot: {
            name: '铁锅',
            category: '炊具',
            era: '汉-唐',
            description: '日常炊具，表面质量要求高',
            moldComplexity: 3,
            baseParams: {
                recommendedTemp: 1450,
                recommendedHumidity: 12,
                minIntegrity: 85,
                minSurfaceQuality: 90,
                fillTimeMultiplier: 1.0,
                solidifyTimeMultiplier: 1.0
            },
            moldShape: 'pot',
            typicalDefects: ['气孔', '冷隔', '粘模']
        },
        ding: {
            name: '铜鼎',
            category: '礼器',
            era: '商周',
            description: '大型礼器，铸造难度极大',
            moldComplexity: 5,
            baseParams: {
                recommendedTemp: 1500,
                recommendedHumidity: 10,
                minIntegrity: 95,
                minSurfaceQuality: 95,
                fillTimeMultiplier: 2.0,
                solidifyTimeMultiplier: 1.8
            },
            moldShape: 'ding',
            typicalDefects: ['缩孔', '气孔', '冷隔', '裂纹']
        }
    },

    getTypes() {
        return Object.keys(this.types);
    },

    getTypeList() {
        return Object.keys(this.types).map(key => ({
            id: key,
            name: this.types[key].name,
            category: this.types[key].category,
            era: this.types[key].era
        }));
    },

    getIronware(type) {
        return this.types[type] || null;
    },

    getRecommendedParams(type) {
        const ironware = this.types[type];
        return ironware ? ironware.baseParams : null;
    },

    getMoldShape(type) {
        const ironware = this.types[type];
        return ironware ? ironware.moldShape : 'pot';
    },

    adjustSimulationParams(type, baseResult) {
        const ironware = this.types[type];
        if (!ironware) return baseResult;

        const params = ironware.baseParams;
        const result = JSON.parse(JSON.stringify(baseResult));

        result.filling.fillTime = Math.round(result.filling.fillTime * params.fillTimeMultiplier);
        result.solidification.solidifyTime = Math.round(result.solidification.solidifyTime * params.solidifyTimeMultiplier);

        if (ironware.moldComplexity >= 4) {
            result.filling.coldShutCount += 1;
            result.filling.coldShutSeverity = Math.min(100, result.filling.coldShutSeverity + 10);
        }

        if (params.minSurfaceQuality > 85 && result.gas.porosityRate > 1) {
            result.gas.surfaceQuality = Math.max(0, result.gas.surfaceQuality - 10);
        }

        result.summary.fillTime = result.filling.fillTime;
        result.summary.solidifyTime = result.solidification.solidifyTime;
        result.summary.integrity = result.solidification.integrity;
        result.summary.surfaceQuality = result.gas.surfaceQuality;

        return result;
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = AncientIronwareDatabase;
}
