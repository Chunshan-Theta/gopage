import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';

export async function POST(request: NextRequest) {
  try {
    const { url, mode } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    // 获取目标页面
    const response = await axios.get(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    const html = response.data;

    // 注入选择器工具脚本
    const injectedHtml = injectSelectorScript(html, mode);

    return new NextResponse(injectedHtml, {
      headers: {
        'Content-Type': 'text/html',
        'X-Frame-Options': 'SAMEORIGIN',
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

function injectSelectorScript(html: string, mode: string): string {
  const isListMode = mode === 'list';
  
  const script = `
    <style>
      @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
      @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
      }
      @keyframes pulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.05); }
      }
      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes fadeOut {
        from { opacity: 1; }
        to { opacity: 0; }
      }
      @keyframes slideUp {
        from { transform: translateY(20px); opacity: 0; }
        to { transform: translateY(0); opacity: 1; }
      }
    </style>
    <script>
      (function() {
        let selectedFields = {};
        let highlightedElement = null;
        let isListMode = ${isListMode};
        let listElements = [];
        let isModalOpen = false; // 跟踪模态框状态
        
        // 创建控制面板
        const createPanel = () => {
          const panel = document.createElement('div');
          panel.id = 'selector-panel';
          panel.style.cssText = \`
            position: fixed;
            top: 10px;
            right: 10px;
            background: white;
            border: 2px solid #3b82f6;
            border-radius: 8px;
            padding: 16px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            z-index: 999999;
            max-width: 300px;
            font-family: system-ui, -apple-system, sans-serif;
          \`;
          
          panel.innerHTML = \`
            <div style="margin-bottom: 12px;">
              <strong style="color: #1f2937;">選擇模式: \${isListMode ? '列表' : '單頁'}</strong>
            </div>
            <div id="step-indicator" style="
              padding: 8px;
              background: #dbeafe;
              border-radius: 4px;
              margin-bottom: 12px;
              font-size: 12px;
              color: #1e40af;
            ">
              ${isListMode ? '📝 步驟 1/2: 點選列表容器' : '📝 點擊元素並命名欄位'}
            </div>
            <div id="selected-fields" style="margin-bottom: 12px; max-height: 200px; overflow-y: auto;">
              <div style="font-size: 12px; color: #6b7280;">尚未選擇任何欄位</div>
            </div>
            <button id="finish-selection" style="
              width: 100%;
              padding: 8px;
              background: #3b82f6;
              color: white;
              border: none;
              border-radius: 4px;
              cursor: pointer;
              font-weight: 500;
              transition: background 0.2s;
              pointer-events: auto;
            "
            onmouseover="this.style.background='#2563eb'"
            onmouseout="this.style.background='#3b82f6'"
            >完成選擇</button>
            <div style="margin-top: 8px; font-size: 11px; color: #6b7280; line-height: 1.4;">
              ${isListMode ? 
                '提示: 先點選列表項目容器，再選擇內部欄位' : 
                '提示: 點擊頁面元素來選擇欄位'
              }
            </div>
          \`;
          
          document.body.appendChild(panel);
          
          // 使用事件委托处理按钮点击（在捕获阶段执行，确保先于全局处理器）
          panel.addEventListener('click', (e) => {
            const target = e.target;
            if (target.id === 'finish-selection' || target.closest('#finish-selection')) {
              e.stopPropagation(); // 阻止冒泡到全局点击处理器
              e.preventDefault(); // 阻止默认行为
              finishSelection();
            }
          }, true); // 使用捕获阶段
        };
        
        // 更新步骤指示器
        const updateStepIndicator = () => {
          const indicator = document.getElementById('step-indicator');
          if (!indicator) return;
          
          const count = Object.keys(selectedFields).length;
          
          if (isListMode) {
            if (!selectedFields.listSelector) {
              indicator.innerHTML = '📝 步驟 1/2: 點選列表容器';
              indicator.style.background = '#dbeafe';
              indicator.style.color = '#1e40af';
            } else {
              indicator.innerHTML = \`✓ 步驟 2/2: 已選擇 \${count - 1} 個欄位\`;
              indicator.style.background = '#d1fae5';
              indicator.style.color = '#065f46';
            }
          } else {
            if (count === 0) {
              indicator.innerHTML = '📝 點擊元素並命名欄位';
              indicator.style.background = '#dbeafe';
              indicator.style.color = '#1e40af';
            } else {
              indicator.innerHTML = \`✓ 已選擇 \${count} 個欄位\`;
              indicator.style.background = '#d1fae5';
              indicator.style.color = '#065f46';
            }
          }
        };
        
        // 更新面板显示
        const updatePanel = () => {
          const container = document.getElementById('selected-fields');
          if (!container) return;
          
          updateStepIndicator();
          
          if (Object.keys(selectedFields).length === 0) {
            container.innerHTML = '<div style="font-size: 12px; color: #6b7280;">尚未選擇任何欄位</div>';
            return;
          }
          
          container.innerHTML = Object.entries(selectedFields)
            .map(([key, selector]) => \`
              <div style="
                font-size: 12px;
                padding: 8px;
                background: #f3f4f6;
                border-radius: 4px;
                margin-bottom: 4px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                animation: slideIn 0.3s ease;
              ">
                <div style="flex: 1;">
                  <strong style="color: #374151;">\${key}</strong><br/>
                  <code style="color: #6b7280; font-size: 10px; word-break: break-all;">\${selector}</code>
                </div>
                <button 
                  onclick="removeField('\${key}')"
                  style="
                    background: #ef4444;
                    color: white;
                    border: none;
                    border-radius: 4px;
                    padding: 4px 8px;
                    cursor: pointer;
                    font-size: 11px;
                    margin-left: 8px;
                  "
                  onmouseover="this.style.background='#dc2626'"
                  onmouseout="this.style.background='#ef4444'"
                >刪除</button>
              </div>
            \`)
            .join('');
        };
        
        // 删除字段
        window.removeField = (key) => {
          delete selectedFields[key];
          updatePanel();
          showNotification(\`已刪除欄位 "\${key}"\`, 'success');
        };
        
        // 高亮元素
        const highlightElement = (element) => {
          if (highlightedElement) {
            highlightedElement.style.outline = '';
            highlightedElement.style.backgroundColor = '';
          }
          
          element.style.outline = '2px solid #3b82f6';
          element.style.backgroundColor = 'rgba(59, 130, 246, 0.1)';
          highlightedElement = element;
        };
        
        // 生成选择器
        const generateSelector = (element) => {
          // ID 优先
          if (element.id) {
            return '#' + element.id;
          }
          
          // Class 选择器
          if (element.className && typeof element.className === 'string') {
            const classes = element.className.split(' ').filter(c => 
              c && !c.match(/^(hover|active|focus|js-)/)
            );
            if (classes.length > 0) {
              const selector = '.' + classes.join('.');
              if (document.querySelectorAll(selector).length === 1) {
                return selector;
              }
            }
          }
          
          // 路径选择器
          const path = [];
          let current = element;
          
          while (current && current !== document.body) {
            let selector = current.tagName.toLowerCase();
            
            if (current.parentElement) {
              const siblings = Array.from(current.parentElement.children);
              const sameTag = siblings.filter(s => s.tagName === current.tagName);
              
              if (sameTag.length > 1) {
                const index = sameTag.indexOf(current) + 1;
                selector += ':nth-of-type(' + index + ')';
              }
            }
            
            path.unshift(selector);
            current = current.parentElement;
            
            if (path.length >= 4) break;
          }
          
          return path.join(' > ');
        };
        
        // 处理点击事件
        const handleClick = async (e) => {
          const target = e.target;
          
          // 如果点击的是面板内的任何元素，不处理（让面板自己的事件处理器处理）
          if (target.closest('#selector-panel')) {
            return;
          }
          
          // 如果模态框已打开，忽略所有点击
          if (isModalOpen) return;
          
          // 忽略模态框相关元素
          if (target.closest('.modal-overlay')) return;
          
          // 阻止页面元素的默认行为和冒泡
          e.preventDefault();
          e.stopPropagation();
          
          highlightElement(target);
          
          // 列表模式：第一次点击选择列表容器
          if (isListMode && !selectedFields.listSelector) {
            const selector = generateSelector(target);
            const fieldName = 'listSelector';
            selectedFields[fieldName] = selector;
            listElements = Array.from(document.querySelectorAll(selector));
            updatePanel();
            showNotification('✓ 列表容器已選擇！現在請選擇內部欄位', 'success');
            return;
          }
          
          // 询问字段名（使用自定义模态框）
          const fieldName = await showInputModal(
            isListMode ? 
              '這個欄位叫什麼？' :
              '這個欄位叫什麼？',
            isListMode ? 
              'title, link, date' :
              'title, author, content'
          );
          
          if (!fieldName || fieldName.trim() === '') {
            showNotification('已取消選擇', 'error');
            return;
          }
          
          let selector = generateSelector(target);
          
          // 列表模式：生成相对选择器
          if (isListMode && selectedFields.listSelector) {
            const parentSelector = selectedFields.listSelector;
            const parent = target.closest(parentSelector);
            if (parent) {
              // 生成相对于列表项的选择器
              selector = generateRelativeSelector(target, parent);
            }
          }
          
          selectedFields[fieldName.trim()] = selector;
          updatePanel();
          showNotification(\`✓ 欄位 "\${fieldName}" 已新增！\`, 'success');
        };
        
        // 生成相对选择器
        const generateRelativeSelector = (element, parent) => {
          const path = [];
          let current = element;
          
          while (current && current !== parent && current !== document.body) {
            let selector = current.tagName.toLowerCase();
            
            if (current.className && typeof current.className === 'string') {
              const classes = current.className.split(' ').filter(c => 
                c && !c.match(/^(hover|active|focus)/)
              );
              if (classes.length > 0) {
                selector += '.' + classes[0];
              }
            }
            
            path.unshift(selector);
            current = current.parentElement;
            
            if (path.length >= 3) break;
          }
          
          return path.join(' ');
        };
        
        // 显示通知
        const showNotification = (message, type = 'success') => {
          const notification = document.createElement('div');
          notification.style.cssText = \`
            position: fixed;
            top: 80px;
            right: 10px;
            background: \${type === 'success' ? '#10b981' : '#ef4444'};
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.2);
            z-index: 1000000;
            font-size: 14px;
            animation: slideIn 0.3s ease;
          \`;
          notification.textContent = message;
          document.body.appendChild(notification);
          
          setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
          }, 2000);
        };
        
        // 自定义输入模态框
        const showInputModal = (message, placeholder) => {
          return new Promise((resolve) => {
            // 如果已经有模态框打开，直接返回
            if (isModalOpen) {
              resolve(null);
              return;
            }
            
            isModalOpen = true; // 设置标志
            
            // 创建遮罩层
            const overlay = document.createElement('div');
            overlay.className = 'modal-overlay';
            overlay.style.cssText = \`
              position: fixed;
              top: 0;
              left: 0;
              right: 0;
              bottom: 0;
              background: rgba(0, 0, 0, 0.5);
              z-index: 1000001;
              display: flex;
              align-items: center;
              justify-content: center;
              animation: fadeIn 0.2s ease;
            \`;
            
            // 创建模态框
            const modal = document.createElement('div');
            modal.style.cssText = \`
              background: white;
              padding: 24px;
              border-radius: 12px;
              box-shadow: 0 10px 25px rgba(0,0,0,0.3);
              min-width: 400px;
              max-width: 90%;
              animation: slideUp 0.3s ease;
            \`;
            
            modal.innerHTML = \`
              <div style="margin-bottom: 16px;">
                <h3 style="margin: 0 0 8px 0; color: #1f2937; font-size: 18px; font-weight: 600;">
                  \${message}
                </h3>
                <p style="margin: 0; color: #6b7280; font-size: 13px;">
                  例如: \${placeholder}
                </p>
              </div>
              <input 
                type="text" 
                id="field-name-input"
                placeholder="\${placeholder}"
                style="
                  width: 100%;
                  padding: 10px 12px;
                  border: 2px solid #e5e7eb;
                  border-radius: 6px;
                  font-size: 14px;
                  margin-bottom: 16px;
                  box-sizing: border-box;
                  outline: none;
                  transition: border-color 0.2s;
                "
                onfocus="this.style.borderColor='#3b82f6'"
                onblur="this.style.borderColor='#e5e7eb'"
                autofocus
              />
              <div style="display: flex; gap: 8px; justify-content: flex-end;">
                <button
                  id="cancel-btn"
                  style="
                    padding: 8px 16px;
                    background: #f3f4f6;
                    color: #374151;
                    border: none;
                    border-radius: 6px;
                    cursor: pointer;
                    font-size: 14px;
                    font-weight: 500;
                  "
                  onmouseover="this.style.background='#e5e7eb'"
                  onmouseout="this.style.background='#f3f4f6'"
                >取消</button>
                <button
                  id="confirm-btn"
                  style="
                    padding: 8px 16px;
                    background: #3b82f6;
                    color: white;
                    border: none;
                    border-radius: 6px;
                    cursor: pointer;
                    font-size: 14px;
                    font-weight: 500;
                  "
                  onmouseover="this.style.background='#2563eb'"
                  onmouseout="this.style.background='#3b82f6'"
                >確認</button>
              </div>
            \`;
            
            overlay.appendChild(modal);
            document.body.appendChild(overlay);
            
            const input = modal.querySelector('#field-name-input');
            const confirmBtn = modal.querySelector('#confirm-btn');
            const cancelBtn = modal.querySelector('#cancel-btn');
            
            const cleanup = () => {
              isModalOpen = false; // 清除标志
              overlay.style.animation = 'fadeOut 0.2s ease';
              setTimeout(() => overlay.remove(), 200);
            };
            
            const confirm = () => {
              const value = input.value.trim();
              cleanup();
              resolve(value || null);
            };
            
            const cancel = () => {
              cleanup();
              resolve(null);
            };
            
            // 阻止模态框内的事件冒泡
            modal.addEventListener('click', (e) => {
              e.stopPropagation();
            });
            
            confirmBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              confirm();
            });
            cancelBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              cancel();
            });
            overlay.addEventListener('click', (e) => {
              e.stopPropagation();
              if (e.target === overlay) cancel();
            });
            
            input.addEventListener('keydown', (e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                confirm();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                cancel();
              }
            });
          });
        };
        
        // 完成选择
        const finishSelection = () => {
          if (Object.keys(selectedFields).length === 0) {
            showNotification('請先選擇至少一個欄位！', 'error');
            return;
          }
          
          const button = document.getElementById('finish-selection');
          button.textContent = '✓ 已完成';
          button.style.background = '#10b981';
          
          showNotification(\`成功選擇了 \${Object.keys(selectedFields).length} 個欄位！\`, 'success');
          
          // 通过 postMessage 发送给父窗口
          setTimeout(() => {
            window.parent.postMessage({
              type: 'SELECTOR_COMPLETE',
              data: selectedFields
            }, '*');
          }, 500);
        };
        
        // 监听鼠标悬停
        const handleMouseOver = (e) => {
          // 如果模态框已打开，不处理悬停
          if (isModalOpen) return;
          
          const target = e.target;
          if (target.closest('#selector-panel')) return;
          if (target.closest('.modal-overlay')) return;
          highlightElement(target);
        };
        
        // 初始化
        document.addEventListener('DOMContentLoaded', () => {
          createPanel();
          document.addEventListener('click', handleClick, true);
          document.addEventListener('mouseover', handleMouseOver);
        });
        
        // 如果页面已经加载完成
        if (document.readyState === 'complete' || document.readyState === 'interactive') {
          createPanel();
          document.addEventListener('click', handleClick, true);
          document.addEventListener('mouseover', handleMouseOver);
        }
      })();
    </script>
  `;

  // 在 </body> 前插入脚本
  if (html.includes('</body>')) {
    return html.replace('</body>', script + '</body>');
  }

  // 如果没有 body 标签，追加到末尾
  return html + script;
}

