class CastingSimulator {
    constructor() {
        this.canvas = document.getElementById('castingCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.framework = new AncientCastingFramework();
        this.ironwareDB = AncientIronwareDatabase;
        this.porosityChart = null;
        
        this.phase = 'ready';
        this.animationId = null;
        this.ironwareType = 'pot';
        this.temperature = 1450;
        this.humidity = 12;
        
        this.moldOpen = false;
        this.moldOpacity = 1;
        this.fillProgress = 0;
        this.solidifyProgress = 0;
        
        this.ironParticles = [];
        this.simResult = null;
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.initChart();
        this.updateIronwareInfo();
        this.updatePorosityChart();
        this.loadHistory();
        this.draw();
    }
    
    bindEvents() {
        document.getElementById('ironwareSelect').addEventListener('change', (e) => {
            this.ironwareType = e.target.value;
            this.updateIronwareInfo();
            this.updatePorosityChart();
            this.draw();
        });
        
        document.getElementById('temperature').addEventListener('input', (e) => {
            this.temperature = parseInt(e.target.value);
            document.getElementById('tempValue').textContent = `${this.temperature}°C`;
        });
        
        document.getElementById('humidity').addEventListener('input', (e) => {
            this.humidity = parseInt(e.target.value);
            document.getElementById('humidityValue').textContent = `${this.humidity}%`;
            this.updatePorosityChart();
        });
        
        document.getElementById('startBtn').addEventListener('click', () => this.startCasting());
        document.getElementById('resetBtn').addEventListener('click', () => this.reset());
    }
    
    updateIronwareInfo() {
        const info = this.ironwareDB.getIronware(this.ironwareType);
        const params = this.ironwareDB.getRecommendedParams(this.ironwareType);
        
        document.getElementById('ironwareType').textContent = info.name;
        document.getElementById('ironwareHint').textContent = info.description;
        document.getElementById('optTempHint').textContent = 
            `${params.recommendedTemp - 50}-${params.recommendedTemp + 50}°C`;
        document.getElementById('optHumidityHint').textContent = 
            `${Math.max(2, params.recommendedHumidity - 2)}-${Math.min(25, params.recommendedHumidity + 2)}%`;
    }
    
    initChart() {
        const ctx = document.getElementById('porosityChart').getContext('2d');
        this.porosityChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: '气孔率 (%)',
                    data: [],
                    borderColor: '#e67e22',
                    backgroundColor: 'rgba(230, 126, 34, 0.2)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    borderWidth: 2
                }, {
                    label: '最优区间',
                    data: [],
                    borderColor: '#27ae60',
                    backgroundColor: 'rgba(39, 174, 96, 0.1)',
                    fill: '-1',
                    tension: 0,
                    pointRadius: 0,
                    borderWidth: 2,
                    borderDash: [5, 5]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        title: { display: true, text: '泥范湿度 (%)', color: '#a0a0a0' },
                        grid: { color: 'rgba(255, 255, 255, 0.1)' },
                        ticks: { color: '#bdc3c7' }
                    },
                    y: {
                        title: { display: true, text: '气孔率 (%)', color: '#a0a0a0' },
                        grid: { color: 'rgba(255, 255, 255, 0.1)' },
                        ticks: { color: '#bdc3c7' },
                        min: 0
                    }
                }
            }
        });
    }
    
    updatePorosityChart() {
        if (!this.porosityChart) return;
        
        const labels = [];
        const porosityData = [];
        const optimalData = [];
        
        for (let h = 2; h <= 25; h++) {
            labels.push(h);
            const result = this.framework.gas.calculate(h, this.temperature);
            porosityData.push(result.porosityRate);
            optimalData.push(h >= 10 && h <= 15 ? result.porosityRate : null);
        }
        
        this.porosityChart.data.labels = labels;
        this.porosityChart.data.datasets[0].data = porosityData;
        this.porosityChart.data.datasets[1].data = optimalData;
        
        this.porosityChart.update('none');
    }
    
    async startCasting() {
        if (this.phase !== 'ready') return;
        document.getElementById('startBtn').disabled = true;
        
        let baseResult = this.framework.simulate(this.temperature, this.humidity);
        this.simResult = this.ironwareDB.adjustSimulationParams(this.ironwareType, baseResult);
        
        try {
            const response = await fetch('/api/calculate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    temperature: this.temperature, 
                    humidity: this.humidity,
                    ironwareType: this.ironwareType
                })
            });
            if (response.ok) {
                const serverResult = await response.json();
                Object.assign(this.simResult.summary, serverResult);
            }
        } catch (e) {
            // use framework result as fallback
        }
        
        await this.runAnimation();
    }
    
    async runAnimation() {
        this.phase = 'pouring';
        this.updatePhaseText('🔥 浇铸中...');
        await this.animatePouring();
        
        this.phase = 'filling';
        this.updatePhaseText('⚗️ 充型中...');
        await this.animateFilling();
        
        this.phase = 'solidifying';
        this.updatePhaseText('❄️ 凝固中...');
        await this.animateSolidifying();
        
        this.phase = 'unmolding';
        this.updatePhaseText('🔨 脱范中...');
        await this.animateUnmolding();
        
        this.phase = 'complete';
        this.updatePhaseText('✅ 完成!');
        this.showResults();
        this.showOptimizeSuggestions();
        await this.saveRecord();
        
        document.getElementById('startBtn').disabled = false;
    }
    
    animatePouring() {
        return new Promise(resolve => {
            const startTime = Date.now();
            const duration = 2000;
            const animate = () => {
                const progress = Math.min((Date.now() - startTime) / duration, 1);
                this.ironParticles = [];
                for (let i = 0; i < Math.floor(progress * 30); i++) {
                    this.ironParticles.push({
                        x: 550 + (Math.random() - 0.5) * 20,
                        y: 50 + progress * 200 + Math.random() * 50,
                        r: 3 + Math.random() * 4
                    });
                }
                this.draw();
                if (progress < 1) requestAnimationFrame(animate);
                else resolve();
            };
            animate();
        });
    }
    
    animateFilling() {
        return new Promise(resolve => {
            const startTime = Date.now();
            const duration = this.simResult ? this.simResult.summary.fillTime : 3000;
            const animate = () => {
                this.fillProgress = Math.min((Date.now() - startTime) / Math.max(2000, duration), 1);
                this.ironParticles = [];
                for (let i = 0; i < 15; i++) {
                    this.ironParticles.push({
                        x: 550 + (Math.random() - 0.5) * 20,
                        y: 100 + Math.random() * 100,
                        r: 2 + Math.random() * 3
                    });
                }
                this.draw();
                if (this.fillProgress < 1) requestAnimationFrame(animate);
                else resolve();
            };
            animate();
        });
    }
    
    animateSolidifying() {
        return new Promise(resolve => {
            const startTime = Date.now();
            const duration = this.simResult ? this.simResult.summary.solidifyTime : 5000;
            const animate = () => {
                this.solidifyProgress = Math.min((Date.now() - startTime) / Math.max(3000, duration), 1);
                this.draw();
                if (this.solidifyProgress < 1) requestAnimationFrame(animate);
                else resolve();
            };
            animate();
        });
    }
    
    animateUnmolding() {
        return new Promise(resolve => {
            const startTime = Date.now();
            const duration = 2000;
            const animate = () => {
                const progress = Math.min((Date.now() - startTime) / duration, 1);
                this.moldOpacity = 1 - progress;
                this.moldOpen = progress > 0.3;
                this.draw();
                if (progress < 1) requestAnimationFrame(animate);
                else resolve();
            };
            animate();
        });
    }
    
    updatePhaseText(text) {
        document.getElementById('phaseText').textContent = text;
    }
    
    showResults() {
        if (!this.simResult) return;
        const { summary, filling, gas, solidification } = this.simResult;
        
        document.getElementById('integrityBar').style.width = `${Math.round(summary.integrity)}%`;
        document.getElementById('integrityValue').textContent = `${Math.round(summary.integrity)}%`;
        document.getElementById('surfaceBar').style.width = `${Math.round(summary.surfaceQuality)}%`;
        document.getElementById('surfaceValue').textContent = `${Math.round(summary.surfaceQuality)}%`;
        
        document.getElementById('surfaceBubblesValue').textContent = gas.surfaceBubbles;
        document.getElementById('subsurfaceBubblesValue').textContent = gas.subsurfaceBubbles;
        document.getElementById('porosityRateValue').textContent = `${gas.porosityRate}%`;
        document.getElementById('avgBubbleSizeValue').textContent = `${gas.avgBubbleSize}mm`;
        document.getElementById('coldShutCountValue').textContent = filling.coldShutCount;
        document.getElementById('coldShutSeverityValue').textContent = `${filling.coldShutSeverity}%`;
        document.getElementById('crackCountValue').textContent = solidification.crackCount;
        
        document.getElementById('frameworkFillTemp').textContent = `${filling.flowFrontTemp}°C`;
        document.getElementById('frameworkFillability').textContent = `${Math.round(filling.fillability)}%`;
        document.getElementById('frameworkGasPressure').textContent = `${gas.gasPressure}`;
        document.getElementById('frameworkMoldCond').textContent = gas.moldCondition;
        document.getElementById('frameworkShrinkage').textContent = `${solidification.shrinkage}%`;
        document.getElementById('frameworkSolidTime').textContent = `${Math.round(solidification.solidifyTime / 1000)}s`;
        
        document.getElementById('defectPanel').style.display = 'block';
        document.getElementById('frameworkPanel').style.display = 'block';
    }
    
    showOptimizeSuggestions() {
        if (!this.simResult) return;
        
        const suggestions = [];
        const { summary, filling, gas, solidification } = this.simResult;
        const ironware = this.ironwareDB.getIronware(this.ironwareType);
        const params = ironware.baseParams;
        
        if (summary.integrity >= params.minIntegrity && summary.surfaceQuality >= params.minSurfaceQuality) {
            suggestions.push({
                type: 'success',
                title: '🎉 铸造合格',
                desc: `铸件质量达到${ironware.name}的工艺要求`
            });
        }
        
        if (filling.coldShutCount > 0) {
            const delta = params.recommendedTemp - this.temperature;
            suggestions.push({
                type: 'warning',
                title: '⚠️ 冷隔缺陷',
                desc: `流动前沿温度${filling.flowFrontTemp}°C偏低，建议提高浇铸温度${delta > 0 ? delta : 50}°C`
            });
        }
        
        if (gas.porosityRate > 1) {
            if (this.humidity > 15) {
                suggestions.push({
                    type: 'error',
                    title: '❌ 气孔超标',
                    desc: `湿度${this.humidity}%过高导致气孔率${gas.porosityRate}%，建议降低泥范湿度至10-15%`
                });
            } else if (this.humidity < 10) {
                suggestions.push({
                    type: 'warning',
                    title: '⚠️ 表面气孔',
                    desc: `湿度${this.humidity}%过低导致泥范粉化，建议提高湿度至10-15%`
                });
            }
        }
        
        if (solidification.crackCount > 0) {
            suggestions.push({
                type: 'error',
                title: '❌ 裂纹缺陷',
                desc: '铸件完整性不足，建议优化冷却速率或提高泥范退让性'
            });
        }
        
        if (suggestions.length === 0 || (suggestions.length === 1 && suggestions[0].type === 'success')) {
            suggestions.push({
                type: 'info',
                title: '💡 工艺优化',
                desc: `当前参数接近最优，${ironware.name}推荐温度${params.recommendedTemp}°C，湿度${params.recommendedHumidity}%`
            });
        }
        
        const container = document.getElementById('optimizeContent');
        container.innerHTML = suggestions.map(s => `
            <div class="optimize-suggestion ${s.type}">
                <div class="title">${s.title}</div>
                <div class="desc">${s.desc}</div>
            </div>
        `).join('');
        
        document.getElementById('optimizePanel').style.display = 'block';
    }
    
    async saveRecord() {
        if (!this.simResult) return;
        const snapshot = this.canvas.toDataURL('image/png');
        const serialized = this.framework.serialize(this.simResult);
        
        try {
            await fetch('/api/records', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ironwareType: this.ironwareType,
                    temperature: this.temperature,
                    humidity: this.humidity,
                    integrity: serialized.integrity,
                    surfaceQuality: serialized.surfaceQuality,
                    snapshot,
                    filling: serialized.filling,
                    gas: serialized.gas,
                    solidification: serialized.solidification
                })
            });
            await this.loadHistory();
        } catch (e) {
            console.log('保存记录失败');
        }
    }
    
    async loadHistory() {
        try {
            const response = await fetch('/api/records?limit=5');
            const records = await response.json();
            this.renderHistory(records);
        } catch (e) {
            console.log('加载历史失败');
        }
    }
    
    renderHistory(records) {
        const container = document.getElementById('historyList');
        if (records.length === 0) {
            container.innerHTML = '<p class="empty">暂无记录</p>';
            return;
        }
        
        container.innerHTML = records.map(r => {
            const gas = r.gas || {};
            const filling = r.filling || {};
            const solid = r.solidification || {};
            const ironware = this.ironwareDB.getIronware(r.ironwareType);
            const name = ironware ? ironware.name : '未知';
            
            const totalBubbles = (gas.surfaceBubbles || 0) + (gas.subsurfaceBubbles || 0);
            const porosity = gas.porosityRate || 0;
            
            let badges = '';
            if (totalBubbles > 0) {
                badges += `<span class="badge badge-gas">气孔 ${porosity}%</span>`;
            }
            if ((filling.coldShutCount || 0) > 0) {
                badges += `<span class="badge badge-cold">冷隔</span>`;
            }
            if ((solid.crackCount || 0) > 0) {
                badges += `<span class="badge badge-crack">裂纹</span>`;
            }
            
            return `
            <div class="history-item">
                <div class="params">
                    <span>🏺 ${name}</span>
                    <span>🌡️ ${r.temperature}°C</span>
                    <span>💧 ${r.humidity}%</span>
                </div>
                <div class="scores">
                    <span>完整性: ${Math.round(r.integrity)}%</span>
                    <span>表面: ${Math.round(r.surfaceQuality)}%</span>
                </div>
                ${badges ? `<div class="badge-row">${badges}</div>` : ''}
                <div class="time">${new Date(r.createdAt).toLocaleString('zh-CN')}</div>
            </div>`;
        }).join('');
    }
    
    reset() {
        this.phase = 'ready';
        this.fillProgress = 0;
        this.solidifyProgress = 0;
        this.moldOpacity = 1;
        this.moldOpen = false;
        this.ironParticles = [];
        this.simResult = null;
        
        this.updatePhaseText('准备阶段');
        document.getElementById('integrityBar').style.width = '0%';
        document.getElementById('integrityValue').textContent = '--%';
        document.getElementById('surfaceBar').style.width = '0%';
        document.getElementById('surfaceValue').textContent = '--%';
        document.getElementById('defectPanel').style.display = 'none';
        document.getElementById('frameworkPanel').style.display = 'none';
        document.getElementById('optimizePanel').style.display = 'none';
        document.getElementById('startBtn').disabled = false;
        
        this.draw();
    }
    
    draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.drawBackground();
        this.drawFurnace();
        
        if (this.phase === 'unmolding' || this.phase === 'complete') {
            if (this.moldOpen) this.drawOuterMold(this.moldOpacity * 0.5, -30);
            this.drawCasting();
            if (this.moldOpen) this.drawOuterMold(this.moldOpacity * 0.5, 30);
        } else {
            this.drawOuterMold(this.moldOpacity, 0);
            this.drawInnerMold();
            if (this.fillProgress > 0) this.drawMoltenIron();
        }
        
        if (this.phase === 'pouring' || this.phase === 'filling') {
            this.drawIronStream();
            this.drawIronParticles();
        }
        
        if (this.phase === 'complete' && this.simResult) {
            this.drawColdShuts();
            this.drawDefects();
        }
    }
    
    drawBackground() {
        const ctx = this.ctx;
        const gradient = ctx.createRadialGradient(400, 250, 0, 400, 250, 400);
        gradient.addColorStop(0, '#1a1a2e');
        gradient.addColorStop(1, '#0d0d1a');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        for (let i = 0; i < 50; i++) {
            ctx.beginPath();
            ctx.arc(Math.random() * this.canvas.width, Math.random() * this.canvas.height, Math.random() * 1.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    drawFurnace() {
        const ctx = this.ctx;
        ctx.fillStyle = '#4a3728';
        ctx.fillRect(520, 30, 100, 80);
        
        const fireIntensity = this.phase === 'pouring' || this.phase === 'filling' ? 1 : 0.3;
        const fireGradient = ctx.createRadialGradient(570, 70, 0, 570, 70, 40);
        fireGradient.addColorStop(0, `rgba(255, 200, 50, ${fireIntensity})`);
        fireGradient.addColorStop(0.5, `rgba(255, 100, 30, ${fireIntensity * 0.7})`);
        fireGradient.addColorStop(1, 'rgba(255, 50, 0, 0)');
        ctx.fillStyle = fireGradient;
        ctx.fillRect(520, 30, 100, 80);
        
        ctx.fillStyle = '#5d4e37';
        ctx.beginPath();
        ctx.moveTo(530, 110);
        ctx.lineTo(610, 110);
        ctx.lineTo(590, 140);
        ctx.lineTo(550, 140);
        ctx.closePath();
        ctx.fill();
        
        if (this.phase === 'pouring' || this.phase === 'filling') {
            ctx.fillStyle = '#8b4513';
            ctx.save();
            ctx.translate(570, 100);
            ctx.rotate(-0.3);
            ctx.fillRect(-20, -15, 80, 30);
            ctx.restore();
        }
    }
    
    drawIronStream() {
        const ctx = this.ctx;
        const gradient = ctx.createLinearGradient(570, 140, 550, 250);
        gradient.addColorStop(0, '#ffd700');
        gradient.addColorStop(0.5, '#ff6600');
        gradient.addColorStop(1, '#ff3300');
        
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(570, 140);
        ctx.quadraticCurveTo(560, 200, 550, 250);
        ctx.stroke();
        
        ctx.shadowColor = '#ff6600';
        ctx.shadowBlur = 20;
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
    
    drawIronParticles() {
        const ctx = this.ctx;
        this.ironParticles.forEach(p => {
            const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
            gradient.addColorStop(0, '#ffff00');
            gradient.addColorStop(0.5, '#ff6600');
            gradient.addColorStop(1, 'rgba(255, 0, 0, 0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
        });
    }
    
    drawOuterMold(opacity, offsetX) {
        const ctx = this.ctx;
        ctx.globalAlpha = opacity;
        
        const shape = this.ironwareDB.getMoldShape(this.ironwareType);
        
        ctx.fillStyle = '#8b7355';
        ctx.beginPath();
        
        switch (shape) {
            case 'sword':
                ctx.moveTo(350 + offsetX, 160);
                ctx.lineTo(450 + offsetX, 160);
                ctx.lineTo(480 + offsetX, 420);
                ctx.lineTo(320 + offsetX, 420);
                break;
            case 'plow':
                ctx.moveTo(320 + offsetX, 180);
                ctx.lineTo(480 + offsetX, 180);
                ctx.lineTo(500 + offsetX, 350);
                ctx.lineTo(420 + offsetX, 420);
                ctx.lineTo(300 + offsetX, 420);
                ctx.lineTo(280 + offsetX, 350);
                break;
            case 'axe':
                ctx.moveTo(300 + offsetX, 200);
                ctx.lineTo(500 + offsetX, 200);
                ctx.lineTo(520 + offsetX, 320);
                ctx.lineTo(500 + offsetX, 420);
                ctx.lineTo(300 + offsetX, 420);
                ctx.lineTo(280 + offsetX, 320);
                break;
            case 'ding':
            case 'cauldron':
                ctx.moveTo(270 + offsetX, 160);
                ctx.lineTo(530 + offsetX, 160);
                ctx.lineTo(520 + offsetX, 430);
                ctx.lineTo(280 + offsetX, 430);
                break;
            default:
                ctx.moveTo(280 + offsetX, 180);
                ctx.lineTo(520 + offsetX, 180);
                ctx.lineTo(500 + offsetX, 420);
                ctx.lineTo(300 + offsetX, 420);
        }
        ctx.closePath();
        ctx.fill();
        
        ctx.strokeStyle = '#6b5344';
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.moveTo(290 + offsetX + i * 45, 190);
            ctx.lineTo(285 + offsetX + i * 45, 410);
            ctx.stroke();
        }
        
        ctx.fillStyle = '#a08060';
        ctx.fillRect(370 + offsetX, 170, 60, 20);
        
        ctx.globalAlpha = 1;
    }
    
    drawInnerMold() {
        const ctx = this.ctx;
        const shape = this.ironwareDB.getMoldShape(this.ironwareType);
        
        ctx.fillStyle = '#6b5a48';
        
        switch (shape) {
            case 'sword':
                ctx.beginPath();
                ctx.moveTo(390, 180);
                ctx.lineTo(410, 180);
                ctx.lineTo(420, 400);
                ctx.lineTo(380, 400);
                ctx.closePath();
                ctx.fill();
                break;
            case 'plow':
                ctx.beginPath();
                ctx.moveTo(360, 220);
                ctx.lineTo(440, 220);
                ctx.lineTo(450, 380);
                ctx.lineTo(350, 380);
                ctx.closePath();
                ctx.fill();
                break;
            case 'axe':
                ctx.beginPath();
                ctx.moveTo(340, 240);
                ctx.lineTo(460, 240);
                ctx.lineTo(470, 380);
                ctx.lineTo(330, 380);
                ctx.closePath();
                ctx.fill();
                break;
            case 'ding':
            case 'cauldron':
                ctx.beginPath();
                ctx.ellipse(400, 300, 110, 130, 0, 0, Math.PI * 2);
                ctx.fill();
                break;
            default:
                ctx.beginPath();
                ctx.ellipse(400, 300, 100, 120, 0, 0, Math.PI * 2);
                ctx.fill();
        }
        
        ctx.fillStyle = '#5a4938';
        ctx.beginPath();
        ctx.moveTo(370, 200);
        ctx.lineTo(430, 200);
        ctx.lineTo(415, 260);
        ctx.lineTo(385, 260);
        ctx.closePath();
        ctx.fill();
    }
    
    drawMoltenIron() {
        const ctx = this.ctx;
        const fillHeight = this.fillProgress;
        
        ctx.save();
        const shape = this.ironwareDB.getMoldShape(this.ironwareType);
        
        ctx.beginPath();
        switch (shape) {
            case 'sword':
                ctx.rect(380, 180, 40, 220);
                break;
            case 'plow':
                ctx.rect(350, 220, 100, 160);
                break;
            case 'axe':
                ctx.rect(330, 240, 140, 140);
                break;
            case 'ding':
            case 'cauldron':
                ctx.ellipse(400, 300, 105, 125, 0, 0, Math.PI * 2);
                break;
            default:
                ctx.ellipse(400, 300, 95, 115, 0, 0, Math.PI * 2);
        }
        ctx.clip();
        
        const y = 410 - fillHeight * 220;
        const gradient = ctx.createLinearGradient(400, y, 400, 415);
        gradient.addColorStop(0, '#ffdd00');
        gradient.addColorStop(0.3, '#ff8800');
        gradient.addColorStop(0.7, '#ff4400');
        gradient.addColorStop(1, '#aa2200');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(305, y, 190, 415 - y);
        
        ctx.shadowColor = '#ff6600';
        ctx.shadowBlur = 30;
        ctx.fillRect(305, y, 190, 10);
        ctx.shadowBlur = 0;
        
        ctx.restore();
        
        if (fillHeight > 0.3 && this.humidity > 18) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            for (let i = 0; i < 5; i++) {
                ctx.beginPath();
                ctx.arc(
                    350 + Math.random() * 100,
                    y + 20 + Math.random() * 50,
                    3 + Math.random() * 4,
                    0, Math.PI * 2
                );
                ctx.fill();
            }
        }
    }
    
    drawCasting() {
        const ctx = this.ctx;
        const coolFactor = this.phase === 'complete' ? 1 : this.solidifyProgress;
        const shape = this.ironwareDB.getMoldShape(this.ironwareType);
        
        const ironGradient = ctx.createRadialGradient(400, 330, 0, 400, 330, 100);
        if (coolFactor < 0.5) {
            ironGradient.addColorStop(0, '#ffcc00');
            ironGradient.addColorStop(0.5, '#ff6600');
            ironGradient.addColorStop(1, '#8b4513');
        } else {
            ironGradient.addColorStop(0, '#8b7355');
            ironGradient.addColorStop(0.5, '#6b5a48');
            ironGradient.addColorStop(1, '#4a3f35');
        }
        
        ctx.fillStyle = ironGradient;
        
        switch (shape) {
            case 'sword':
                ctx.beginPath();
                ctx.moveTo(395, 170);
                ctx.lineTo(405, 170);
                ctx.quadraticCurveTo(415, 280, 420, 410);
                ctx.lineTo(380, 410);
                ctx.quadraticCurveTo(385, 280, 395, 170);
                ctx.closePath();
                ctx.fill();
                
                ctx.fillStyle = '#5a4938';
                ctx.fillRect(385, 165, 30, 15);
                break;
                
            case 'plow':
                ctx.beginPath();
                ctx.moveTo(330, 250);
                ctx.lineTo(470, 250);
                ctx.lineTo(480, 370);
                ctx.quadraticCurveTo(400, 400, 320, 370);
                ctx.closePath();
                ctx.fill();
                break;
                
            case 'axe':
                ctx.beginPath();
                ctx.moveTo(320, 270);
                ctx.lineTo(480, 270);
                ctx.lineTo(490, 360);
                ctx.lineTo(310, 360);
                ctx.closePath();
                ctx.fill();
                
                ctx.fillStyle = '#5a4938';
                ctx.fillRect(385, 360, 30, 50);
                break;
                
            case 'ding':
            case 'cauldron':
                ctx.beginPath();
                ctx.moveTo(300, 220);
                ctx.quadraticCurveTo(280, 320, 310, 420);
                ctx.lineTo(490, 420);
                ctx.quadraticCurveTo(520, 320, 500, 220);
                ctx.quadraticCurveTo(400, 200, 300, 220);
                ctx.closePath();
                ctx.fill();
                
                ctx.strokeStyle = 'rgba(139, 115, 85, 0.6)';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(350, 220);
                ctx.quadraticCurveTo(400, 210, 450, 220);
                ctx.stroke();
                break;
                
            default:
                ctx.beginPath();
                ctx.moveTo(310, 250);
                ctx.quadraticCurveTo(300, 300, 320, 400);
                ctx.lineTo(480, 400);
                ctx.quadraticCurveTo(500, 300, 490, 250);
                ctx.quadraticCurveTo(400, 230, 310, 250);
                ctx.closePath();
                ctx.fill();
                
                ctx.strokeStyle = 'rgba(139, 115, 85, 0.8)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(315, 255);
                ctx.quadraticCurveTo(400, 240, 485, 255);
                ctx.stroke();
        }
    }
    
    drawColdShuts() {
        const ctx = this.ctx;
        if (!this.simResult) return;
        const coldShuts = this.simResult.defects.coldShuts;
        if (!coldShuts || coldShuts.length === 0) return;
        
        coldShuts.forEach(cs => {
            const alpha = 0.4 + cs.severity * 0.5;
            ctx.strokeStyle = `rgba(80, 80, 80, ${alpha})`;
            ctx.lineWidth = 2 + cs.severity * 3;
            ctx.lineCap = 'round';
            
            ctx.beginPath();
            ctx.moveTo(cs.x1, cs.y1);
            const midX = (cs.x1 + cs.x2) / 2;
            const midY = (cs.y1 + cs.y2) / 2 + (Math.random() - 0.5) * 5;
            ctx.quadraticCurveTo(midX, midY, cs.x2, cs.y2);
            ctx.stroke();
            
            ctx.strokeStyle = `rgba(50, 50, 50, ${alpha * 0.5})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(cs.x1 + 2, cs.y1 + 2);
            ctx.quadraticCurveTo(midX + 2, midY + 2, cs.x2 + 2, cs.y2 + 2);
            ctx.stroke();
        });
    }
    
    drawDefects() {
        const ctx = this.ctx;
        if (!this.simResult) return;
        const bubbles = this.simResult.defects.bubbles;
        const cracks = this.simResult.defects.cracks;
        
        if (bubbles && bubbles.length > 0) {
            bubbles.forEach(b => {
                if (b.type === 'subsurface') {
                    ctx.fillStyle = 'rgba(80, 80, 80, 0.8)';
                    ctx.beginPath();
                    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = 'rgba(60, 60, 60, 0.6)';
                    ctx.beginPath();
                    ctx.arc(b.x + 1, b.y + 1, b.r * 0.7, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.fillStyle = 'rgba(120, 120, 120, 0.9)';
                    ctx.beginPath();
                    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = 'rgba(150, 150, 150, 0.5)';
                    ctx.beginPath();
                    ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.3, 0, Math.PI * 2);
                    ctx.fill();
                }
            });
        }
        
        if (cracks && cracks.length > 0) {
            ctx.strokeStyle = '#2a2a2a';
            ctx.lineWidth = 2;
            cracks.forEach(crack => {
                ctx.beginPath();
                ctx.moveTo(crack.points[0].x, crack.points[0].y);
                crack.points.forEach(p => ctx.lineTo(p.x, p.y));
                ctx.stroke();
            });
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new CastingSimulator();
});
