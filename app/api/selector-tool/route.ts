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
    <script>
      (function() {
        let selectedFields = {};
        let highlightedElement = null;
        let isListMode = ${isListMode};
        let listElements = [];
        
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
            ">完成選擇</button>
            <div style="margin-top: 8px; font-size: 11px; color: #6b7280; line-height: 1.4;">
              ${isListMode ? 
                '提示: 先點選列表項目容器，再選擇內部欄位' : 
                '提示: 點擊頁面元素來選擇欄位'
              }
            </div>
          \`;
          
          document.body.appendChild(panel);
          
          document.getElementById('finish-selection').addEventListener('click', finishSelection);
        };
        
        // 更新面板显示
        const updatePanel = () => {
          const container = document.getElementById('selected-fields');
          if (!container) return;
          
          if (Object.keys(selectedFields).length === 0) {
            container.innerHTML = '<div style="font-size: 12px; color: #6b7280;">尚未選擇任何欄位</div>';
            return;
          }
          
          container.innerHTML = Object.entries(selectedFields)
            .map(([key, selector]) => \`
              <div style="
                font-size: 12px;
                padding: 6px;
                background: #f3f4f6;
                border-radius: 4px;
                margin-bottom: 4px;
              ">
                <strong style="color: #374151;">\${key}</strong><br/>
                <code style="color: #6b7280; font-size: 10px;">\${selector}</code>
              </div>
            \`)
            .join('');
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
        const handleClick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          
          const target = e.target;
          
          // 忽略面板点击
          if (target.closest('#selector-panel')) return;
          
          highlightElement(target);
          
          // 列表模式：第一次点击选择列表容器
          if (isListMode && !selectedFields.listSelector) {
            const selector = generateSelector(target);
            const fieldName = 'listSelector';
            selectedFields[fieldName] = selector;
            listElements = Array.from(document.querySelectorAll(selector));
            updatePanel();
            return;
          }
          
          // 询问字段名
          const fieldName = prompt(
            isListMode ? 
              '這個欄位叫什麼？(例如: title, link, date)' :
              '這個欄位叫什麼？(例如: title, author, content)'
          );
          
          if (!fieldName || fieldName.trim() === '') return;
          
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
        
        // 完成选择
        const finishSelection = () => {
          // 通过 postMessage 发送给父窗口
          window.parent.postMessage({
            type: 'SELECTOR_COMPLETE',
            data: selectedFields
          }, '*');
        };
        
        // 监听鼠标悬停
        const handleMouseOver = (e) => {
          const target = e.target;
          if (target.closest('#selector-panel')) return;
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

