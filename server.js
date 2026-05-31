const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { AncientCastingFramework } = require('./public/framework');
const AncientIronwareDatabase = require('./public/ironware-db');

const app = express();
const PORT = 3080;
const framework = new AncientCastingFramework();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DATA_FILE = './casting_data.json';

function readData() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const data = fs.readFileSync(DATA_FILE, 'utf8');
            return JSON.parse(data);
        }
    } catch (e) {
        console.log('读取数据文件失败，创建新文件');
    }
    return { records: [], nextId: 1 };
}

function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function analyzeDefects(records) {
    const defectStats = {
        total: records.length,
        gasDefects: 0,
        coldShutDefects: 0,
        crackDefects: 0,
        avgIntegrity: 0,
        avgSurfaceQuality: 0,
        optimalParams: {
            temperature: 1450,
            humidity: 12
        }
    };

    if (records.length === 0) return defectStats;

    let totalIntegrity = 0;
    let totalSurface = 0;
    let bestIntegrity = 0;

    records.forEach(r => {
        totalIntegrity += r.integrity || 0;
        totalSurface += r.surfaceQuality || 0;

        const gas = r.gas || {};
        const filling = r.filling || {};
        const solid = r.solidification || {};

        if ((gas.surfaceBubbles || 0) > 0 || (gas.subsurfaceBubbles || 0) > 0) {
            defectStats.gasDefects++;
        }
        if ((filling.coldShutCount || 0) > 0) {
            defectStats.coldShutDefects++;
        }
        if ((solid.crackCount || 0) > 0) {
            defectStats.crackDefects++;
        }

        if ((r.integrity || 0) > bestIntegrity) {
            bestIntegrity = r.integrity;
            defectStats.optimalParams = {
                temperature: r.temperature,
                humidity: r.humidity
            };
        }
    });

    defectStats.avgIntegrity = Math.round(totalIntegrity / records.length);
    defectStats.avgSurfaceQuality = Math.round(totalSurface / records.length);

    return defectStats;
}

console.log(`古代铸造框架 v${framework.version} 已加载`);
console.log(`古代铁器数据库: ${AncientIronwareDatabase.getTypes().length} 种铁器已加载`);
console.log('已初始化JSON数据存储');

app.get('/api/ironware', (req, res) => {
    const types = AncientIronwareDatabase.getTypes().map(type => ({
        id: type,
        ...AncientIronwareDatabase.getIronware(type)
    }));
    res.json(types);
});

app.get('/api/ironware/:type', (req, res) => {
    const type = req.params.type;
    const ironware = AncientIronwareDatabase.getIronware(type);
    if (!ironware) {
        return res.status(404).json({ error: '铁器类型不存在' });
    }
    const params = AncientIronwareDatabase.getRecommendedParams(type);
    const moldShape = AncientIronwareDatabase.getMoldShape(type);
    res.json({ ironware, params, moldShape });
});

app.post('/api/calculate', (req, res) => {
    const { temperature, humidity, ironwareType = 'pot' } = req.body;
    const baseResult = framework.simulate(temperature, humidity);
    const adjustedResult = AncientIronwareDatabase.adjustSimulationParams(ironwareType, baseResult);
    const serialized = framework.serialize(adjustedResult);

    res.json({
        integrity: serialized.integrity,
        surfaceQuality: serialized.surfaceQuality,
        fillTime: serialized.fillTime,
        solidifyTime: serialized.solidifyTime,
        filling: serialized.filling,
        gas: serialized.gas,
        solidification: serialized.solidification,
        ironwareType
    });
});

app.get('/api/optimize/:type', (req, res) => {
    const type = req.params.type;
    const ironware = AncientIronwareDatabase.getIronware(type);
    if (!ironware) {
        return res.status(404).json({ error: '铁器类型不存在' });
    }

    const params = ironware.baseParams;
    const data = readData();
    const typeRecords = data.records.filter(r => r.ironwareType === type);

    const suggestions = [];
    suggestions.push({
        type: 'info',
        title: '推荐工艺参数',
        desc: `${ironware.name}推荐浇铸温度${params.recommendedTemp}°C，泥范湿度${params.recommendedHumidity}%`
    });

    suggestions.push({
        type: 'info',
        title: '典型缺陷',
        desc: ironware.typicalDefects.join('、')
    });

    if (typeRecords.length > 0) {
        const stats = analyzeDefects(typeRecords);
        suggestions.push({
            type: 'success',
            title: '历史最优参数',
            desc: `基于${typeRecords.length}次历史记录，最优温度${stats.optimalParams.temperature}°C，湿度${stats.optimalParams.humidity}%`
        });
    }

    res.json({
        ironware: ironware.name,
        recommendedParams: {
            temperature: params.recommendedTemp,
            humidity: params.recommendedHumidity,
            qualityStandard: `完整性≥${params.minIntegrity}%, 表面质量≥${params.minSurfaceQuality}%`
        },
        suggestions,
        historicalStats: analyzeDefects(typeRecords)
    });
});

app.get('/api/analysis/stats', (req, res) => {
    const data = readData();
    const stats = analyzeDefects(data.records);

    const byIronwareType = {};
    data.records.forEach(r => {
        const type = r.ironwareType || 'pot';
        if (!byIronwareType[type]) {
            byIronwareType[type] = { count: 0, avgIntegrity: 0, total: 0 };
        }
        byIronwareType[type].count++;
        byIronwareType[type].total += r.integrity || 0;
    });

    Object.keys(byIronwareType).forEach(type => {
        byIronwareType[type].avgIntegrity = Math.round(
            byIronwareType[type].total / byIronwareType[type].count
        );
        delete byIronwareType[type].total;
    });

    res.json({
        overall: stats,
        byIronwareType
    });
});

app.get('/api/analysis/porosity-curve', (req, res) => {
    const temperature = parseInt(req.query.temp) || 1450;
    const curve = [];
    for (let h = 2; h <= 25; h++) {
        const result = framework.gas.calculate(h, temperature);
        curve.push({
            humidity: h,
            porosityRate: result.porosityRate,
            surfaceBubbles: result.surfaceBubbles,
            subsurfaceBubbles: result.subsurfaceBubbles
        });
    }
    res.json({ temperature, curve });
});

app.post('/api/records', (req, res) => {
    const { ironwareType = 'pot', temperature, humidity, integrity, surfaceQuality, snapshot, filling, gas, solidification } = req.body;

    const data = readData();
    const newRecord = {
        id: data.nextId,
        ironwareType,
        temperature,
        humidity,
        integrity,
        surfaceQuality,
        snapshot,
        filling: filling || {},
        gas: gas || {},
        solidification: solidification || {},
        createdAt: new Date().toISOString()
    };

    data.records.unshift(newRecord);
    data.nextId++;
    writeData(data);

    res.json({ id: newRecord.id });
});

app.get('/api/records', (req, res) => {
    const limit = parseInt(req.query.limit) || 10;
    const ironwareType = req.query.type;
    const data = readData();

    let records = data.records;
    if (ironwareType) {
        records = records.filter(r => r.ironwareType === ironwareType);
    }

    records = records
        .slice(0, limit)
        .map(r => ({
            id: r.id,
            ironwareType: r.ironwareType,
            temperature: r.temperature,
            humidity: r.humidity,
            integrity: r.integrity,
            surfaceQuality: r.surfaceQuality,
            filling: r.filling,
            gas: r.gas,
            solidification: r.solidification,
            createdAt: r.createdAt
        }));

    res.json(records);
});

app.get('/api/records/:id', (req, res) => {
    const data = readData();
    const record = data.records.find(r => r.id === parseInt(req.params.id));
    res.json(record || null);
});

app.listen(PORT, () => {
    console.log(`古代泥范铸造模拟服务运行在 http://localhost:${PORT}`);
    console.log(`可用API端点:`);
    console.log(`  GET  /api/ironware - 获取铁器类型列表`);
    console.log(`  GET  /api/ironware/:type - 获取铁器详情`);
    console.log(`  GET  /api/optimize/:type - 获取工艺优化建议`);
    console.log(`  GET  /api/analysis/stats - 获取缺陷统计`);
    console.log(`  GET  /api/analysis/porosity-curve - 获取气孔率曲线`);
    console.log(`  POST /api/calculate - 计算铸造结果`);
    console.log(`  POST /api/records - 保存铸造记录`);
});
